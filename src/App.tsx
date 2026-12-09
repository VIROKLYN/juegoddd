import { useCallback, useEffect, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { GameHud } from './components/GameHud';
import { PitchCanvas } from './components/PitchCanvas';
import { OfflineIndicator } from './components/PWAInstallButton';
import { TitleScreen } from './components/TitleScreen';
import { soundEngine } from './game/audio';
import {
  applyShot,
  computeCpuShot,
  createMatchState,
  stepMatchPhysics,
} from './game/physics';
import type { ClientWsMessage, RoomLobbySnapshot, ServerWsMessage } from './game/protocol';
import type {
  AimState,
  CpuDifficulty,
  EmoteEvent,
  FormationId,
  GameMode,
  MatchConfig,
  MatchRuleMode,
  MatchState,
  PhysicsEvent,
  Side,
  TeamId,
} from './game/types';

type ScreenState = 'title' | 'playing' | 'paused' | 'gameover';

function buildDefaultMatchConfig(
  homeTeamId: TeamId,
  awayTeamId: TeamId,
  homeFormation: FormationId,
  awayFormation: FormationId,
  ruleMode: MatchRuleMode,
  gameMode: GameMode,
  homeName: string
): MatchConfig {
  const safeAwayTeam =
    awayTeamId === homeTeamId && homeTeamId === 'america' ? 'america_away' : awayTeamId;
  return {
    homeTeamId,
    awayTeamId: safeAwayTeam,
    homeFormation,
    awayFormation,
    ruleMode,
    homeName: homeName.trim() || 'Águilas',
    awayName: gameMode === 'cpu' ? 'CPU Rival' : 'Jugador 2',
  };
}

export default function App() {
  const initialParams =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const urlRoom = initialParams?.get('room')?.toUpperCase() || '';
  const urlAutostart = initialParams?.get('autostart') === '1';

  const [screen, setScreen] = useState<ScreenState>(urlAutostart ? 'playing' : 'title');
  const [gameMode, setGameMode] = useState<GameMode>(urlAutostart ? 'cpu' : 'online');
  const [onlineAction, setOnlineAction] = useState<'create' | 'join'>(urlRoom ? 'join' : 'create');
  const [playerName, setPlayerName] = useState('Águila 10');
  const [roomCodeInput, setRoomCodeInput] = useState(urlRoom);

  const [homeTeamId, setHomeTeamId] = useState<TeamId>('america');
  const [awayTeamId, setAwayTeamId] = useState<TeamId>('chivas');
  const [homeFormation, setHomeFormation] = useState<FormationId>('1-2-2');
  const [awayFormation, setAwayFormation] = useState<FormationId>('1-2-2');
  const [ruleMode, setRuleMode] = useState<MatchRuleMode>('clasico');
  const [cpuDifficulty, setCpuDifficulty] = useState<CpuDifficulty>('normal');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);

  const [lobby, setLobby] = useState<RoomLobbySnapshot | null>(null);
  const [superArmed, setSuperArmed] = useState(false);
  const [muted, setMuted] = useState(false);
  const [activeEmotes, setActiveEmotes] = useState<EmoteEvent[]>([]);

  const initialConfig = buildDefaultMatchConfig(
    'america',
    'chivas',
    '1-2-2',
    '1-2-2',
    'clasico',
    'cpu',
    'Águilas'
  );
  const matchStateRef = useRef<MatchState>(createMatchState(initialConfig, 'home'));
  const [hudState, setHudState] = useState<MatchState>(() => matchStateRef.current);

  const remoteAimRef = useRef<{ side: Side; aim: AimState | null } | null>(null);
  const pendingEventsRef = useRef<PhysicsEvent[]>([]);
  const wsRef = useRef<WebSocket | null>(null);
  const cpuThinkTimerRef = useRef<number | null>(null);
  const lastAimSentRef = useRef<number>(0);

  // Register PWA Service Worker
  useEffect(() => {
    try {
      registerSW({ immediate: true });
    } catch {
      // Ignore in test environments
    }
  }, []);

  // Sync document.body.dataset.state cleanly
  useEffect(() => {
    const bodyState =
      screen === 'playing' && hudState.phase === 'finished' ? 'gameover' : screen;
    document.body.dataset.state = bodyState;
  }, [screen, hudState.phase]);

  const handlePhysicsAudio = useCallback((events: PhysicsEvent[]) => {
    for (const ev of events) {
      if (ev.type === 'kick') soundEngine.playKick(ev.intensity, false);
      else if (ev.type === 'super_hit') soundEngine.playKick(1, true);
      else if (ev.type === 'disc_hit') soundEngine.playDiscHit(ev.intensity);
      else if (ev.type === 'wall_hit') soundEngine.playWallHit(ev.intensity);
      else if (ev.type === 'post_hit') soundEngine.playPostHit();
      else if (ev.type === 'goal') soundEngine.playGoal();
    }
  }, []);

  const pushEmote = useCallback((emote: EmoteEvent) => {
    setActiveEmotes((prev) => [...prev.slice(-2), emote]);
    window.setTimeout(() => {
      setActiveEmotes((prev) => prev.filter((item) => item.id !== emote.id));
    }, 2600);
  }, []);

  const closeSocket = useCallback(() => {
    if (wsRef.current) {
      try {
        if (wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'room:leave' } satisfies ClientWsMessage));
        }
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
  }, []);

  // Cleanup socket on unmount
  useEffect(() => {
    return () => {
      closeSocket();
      if (cpuThinkTimerRef.current) window.clearTimeout(cpuThinkTimerRef.current);
    };
  }, [closeSocket]);

  const sendWs = useCallback((msg: ClientWsMessage) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  const connectAndSend = useCallback(
    (initialMsg: ClientWsMessage) => {
      closeSocket();
      setConnecting(true);
      setErrorMsg(null);

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(JSON.stringify(initialMsg));
      };

      ws.onerror = () => {
        setConnecting(false);
        setErrorMsg('No se pudo conectar al servidor en línea. Intenta de nuevo.');
      };

      ws.onmessage = (event) => {
        let msg: ServerWsMessage;
        try {
          msg = JSON.parse(event.data as string) as ServerWsMessage;
        } catch {
          return;
        }

        if (msg.type === 'room:error') {
          setConnecting(false);
          setErrorMsg(msg.message);
          return;
        }

        if (msg.type === 'room:joined') {
          setConnecting(false);
          setLobby(msg.lobby);
          if (msg.state) {
            matchStateRef.current = msg.state;
            setHudState({ ...msg.state });
          } else {
            const placeholder = createMatchState(
              buildDefaultMatchConfig(
                msg.lobby.players.home?.teamId || 'america',
                'chivas',
                msg.lobby.players.home?.formation || '1-2-2',
                '1-2-2',
                msg.lobby.ruleMode,
                'online',
                msg.lobby.players.home?.name || 'Águilas'
              ),
              'home'
            );
            matchStateRef.current = placeholder;
            setHudState({ ...placeholder });
          }
          setSuperArmed(false);
          setScreen('playing');
          return;
        }

        if (msg.type === 'room:updated') {
          setLobby((prev) => (prev ? { ...msg.lobby, mySide: prev.mySide } : null));
          return;
        }

        if (msg.type === 'game:started') {
          matchStateRef.current = msg.state;
          remoteAimRef.current = null;
          setSuperArmed(false);
          setHudState({ ...msg.state });
          soundEngine.playWhistle();
          setScreen('playing');
          return;
        }

        if (msg.type === 'game:state') {
          matchStateRef.current = msg.state;
          setHudState({ ...msg.state });
          if (msg.events && msg.events.length > 0) {
            pendingEventsRef.current.push(...msg.events);
            handlePhysicsAudio(msg.events);
          }
          return;
        }

        if (msg.type === 'game:aim_remote') {
          remoteAimRef.current = msg.aim ? { side: msg.side, aim: msg.aim } : null;
          return;
        }

        if (msg.type === 'game:emote') {
          pushEmote(msg.emote);
        }
      };

      ws.onclose = () => {
        setConnecting(false);
      };
    },
    [closeSocket, handlePhysicsAudio, pushEmote]
  );

  const startOfflineMatch = useCallback(() => {
    closeSocket();
    setLobby(null);
    setErrorMsg(null);
    const cfg = buildDefaultMatchConfig(
      homeTeamId,
      awayTeamId,
      homeFormation,
      awayFormation,
      ruleMode,
      gameMode,
      playerName
    );
    const fresh = createMatchState(cfg, 'home');
    matchStateRef.current = fresh;
    remoteAimRef.current = null;
    setSuperArmed(false);
    setHudState({ ...fresh });
    setScreen('playing');
    soundEngine.playWhistle();
  }, [
    awayFormation,
    awayTeamId,
    closeSocket,
    gameMode,
    homeFormation,
    homeTeamId,
    playerName,
    ruleMode,
  ]);

  const handleStartPrimary = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    if (gameMode === 'online') {
      if (onlineAction === 'create') {
        connectAndSend({
          type: 'room:create',
          playerName: playerName.trim() || 'Águila 10',
          teamId: homeTeamId,
          formation: homeFormation,
          ruleMode,
        });
      } else {
        const cleanCode = roomCodeInput.trim().toUpperCase();
        if (cleanCode.length < 4) {
          setErrorMsg('Escribe el código de 5 letras que te compartieron.');
          return;
        }
        connectAndSend({
          type: 'room:join',
          code: cleanCode,
          playerName: playerName.trim() || 'Rival',
          teamId: homeTeamId,
          formation: homeFormation,
        });
      }
      return;
    }

    startOfflineMatch();
  }, [
    connectAndSend,
    gameMode,
    homeFormation,
    homeTeamId,
    onlineAction,
    playerName,
    roomCodeInput,
    ruleMode,
    startOfflineMatch,
  ]);

  // Local 60Hz simulation loop for CPU & Local 2P
  useEffect(() => {
    if (gameMode === 'online' || screen !== 'playing') return;

    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncCounter = 0;

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const state = matchStateRef.current;
      const prevPhase = state.phase;
      const prevTurn = state.activeSide;
      const prevScoreH = state.score.home;
      const prevScoreA = state.score.away;

      const events = stepMatchPhysics(state, dt);
      if (events.length > 0) {
        pendingEventsRef.current.push(...events);
        handlePhysicsAudio(events);
      }

      hudSyncCounter += 1;
      const changed =
        state.phase !== prevPhase ||
        state.activeSide !== prevTurn ||
        state.score.home !== prevScoreH ||
        state.score.away !== prevScoreA;

      if (changed || hudSyncCounter % 15 === 0) {
        setHudState({
          ...state,
          score: { ...state.score },
          superCharge: { ...state.superCharge },
          stats: { ...state.stats },
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [gameMode, handlePhysicsAudio, screen]);

  // CPU Turn Execution
  useEffect(() => {
    if (gameMode !== 'cpu' || screen !== 'playing') return;
    if (hudState.phase !== 'aiming' || hudState.activeSide !== 'away') return;

    const delay = 620 + Math.random() * 400;
    cpuThinkTimerRef.current = window.setTimeout(() => {
      const state = matchStateRef.current;
      if (state.phase !== 'aiming' || state.activeSide !== 'away') return;
      const decision = computeCpuShot(state, cpuDifficulty);
      if (decision) {
        applyShot(state, decision.discId, decision.pullX, decision.pullY, decision.useSuper);
        soundEngine.playKick(0.75, decision.useSuper);
        setHudState({ ...state });
      }
    }, delay);

    return () => {
      if (cpuThinkTimerRef.current) {
        window.clearTimeout(cpuThinkTimerRef.current);
        cpuThinkTimerRef.current = null;
      }
    };
  }, [cpuDifficulty, gameMode, hudState.activeSide, hudState.phase, screen]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA');
      if (isInput) return;

      if (screen === 'title') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleStartPrimary();
        }
        return;
      }

      if (e.key === 'm' || e.key === 'M') {
        setMuted((prev) => {
          const next = !prev;
          soundEngine.setMuted(next);
          return next;
        });
      } else if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        if (screen === 'playing' && matchStateRef.current.phase !== 'finished') {
          setScreen('paused');
        } else if (screen === 'paused') {
          setScreen('playing');
        }
      } else if (e.key === ' ' && screen === 'playing') {
        e.preventDefault();
        setSuperArmed((v) => !v);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleStartPrimary, screen]);

  const handleAimChange = useCallback(
    (aim: AimState | null) => {
      if (gameMode !== 'online') return;
      const now = performance.now();
      if (aim && now - lastAimSentRef.current < 45) return;
      lastAimSentRef.current = now;
      sendWs({ type: 'game:aim', aim });
    },
    [gameMode, sendWs]
  );

  const handleShoot = useCallback(
    (discId: string, pullX: number, pullY: number, useSuper: boolean) => {
      setSuperArmed(false);
      if (gameMode === 'online') {
        sendWs({ type: 'game:shoot', discId, pullX, pullY, useSuper });
        soundEngine.playKick(Math.min(1, Math.hypot(pullX, pullY) / 135), useSuper);
        return;
      }

      const state = matchStateRef.current;
      const ok = applyShot(state, discId, pullX, pullY, useSuper);
      if (ok) {
        soundEngine.playKick(Math.min(1, Math.hypot(pullX, pullY) / 135), useSuper);
        setHudState({ ...state });
      }
    },
    [gameMode, sendWs]
  );

  const handleSendEmote = useCallback(
    (text: string) => {
      if (gameMode === 'online') {
        sendWs({ type: 'game:emote', text });
      } else {
        pushEmote({
          id: `${Date.now()}`,
          side: hudState.activeSide,
          senderName:
            hudState.activeSide === 'home'
              ? hudState.config.homeName
              : hudState.config.awayName,
          text,
          timestamp: Date.now(),
        });
      }
    },
    [gameMode, hudState.activeSide, hudState.config.awayName, hudState.config.homeName, pushEmote, sendWs]
  );

  const handleExitToMenu = useCallback(() => {
    closeSocket();
    setLobby(null);
    setSuperArmed(false);
    setScreen('title');
  }, [closeSocket]);

  const canControlSide: Side | 'both' | null =
    screen !== 'playing'
      ? null
      : gameMode === 'online'
        ? lobby?.mySide ?? null
        : gameMode === 'cpu'
          ? 'home'
          : 'both';

  const playerViewSide: Side =
    gameMode === 'online' ? lobby?.mySide ?? 'home' : 'home';

  return (
    <div className="h-[100dvh] w-screen overflow-hidden bg-[#07111e]">
      {screen === 'title' ? (
        <TitleScreen
          gameMode={gameMode}
          setGameMode={(m) => {
            setErrorMsg(null);
            setGameMode(m);
          }}
          onlineAction={onlineAction}
          setOnlineAction={(a) => {
            setErrorMsg(null);
            setOnlineAction(a);
          }}
          playerName={playerName}
          setPlayerName={setPlayerName}
          roomCodeInput={roomCodeInput}
          setRoomCodeInput={setRoomCodeInput}
          homeTeamId={homeTeamId}
          setHomeTeamId={setHomeTeamId}
          awayTeamId={awayTeamId}
          setAwayTeamId={setAwayTeamId}
          homeFormation={homeFormation}
          setHomeFormation={setHomeFormation}
          awayFormation={awayFormation}
          setAwayFormation={setAwayFormation}
          ruleMode={ruleMode}
          setRuleMode={setRuleMode}
          cpuDifficulty={cpuDifficulty}
          setCpuDifficulty={setCpuDifficulty}
          errorMsg={errorMsg}
          connecting={connecting}
          onStartPrimary={handleStartPrimary}
        />
      ) : (
        <main className="relative flex h-full w-full flex-col overflow-hidden pt-14 pb-14 sm:pt-16 sm:pb-16">
          <PitchCanvas
            matchStateRef={matchStateRef}
            canControlSide={canControlSide}
            playerViewSide={playerViewSide}
            superArmed={superArmed}
            remoteAimRef={remoteAimRef}
            pendingEventsRef={pendingEventsRef}
            onAimChange={handleAimChange}
            onShoot={handleShoot}
          />
          <GameHud
            gameMode={gameMode}
            matchState={hudState}
            mySide={gameMode === 'online' ? lobby?.mySide ?? 'home' : gameMode === 'cpu' ? 'home' : 'both'}
            superArmed={superArmed}
            onToggleSuper={() => setSuperArmed((v) => !v)}
            muted={muted}
            onToggleMute={() => {
              setMuted((prev) => {
                const next = !prev;
                soundEngine.setMuted(next);
                return next;
              });
            }}
            paused={screen === 'paused'}
            onTogglePause={() =>
              setScreen((s) => (s === 'paused' ? 'playing' : 'paused'))
            }
            onRestart={startOfflineMatch}
            onExitToMenu={handleExitToMenu}
            lobby={lobby}
            activeEmotes={activeEmotes}
            onSendEmote={handleSendEmote}
            onRequestRematch={() => sendWs({ type: 'game:rematch' })}
          />
        </main>
      )}
      <OfflineIndicator />
    </div>
  );
}
