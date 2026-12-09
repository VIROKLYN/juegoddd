import React, { useState } from 'react';
import {
  Check,
  Copy,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Smile,
  Volume2,
  VolumeX,
  Zap,
  LogOut,
} from 'lucide-react';
import { QUICK_EMOTES, TEAMS } from '../game/teams';
import type { RoomLobbySnapshot } from '../game/protocol';
import type { EmoteEvent, GameMode, MatchState, Side } from '../game/types';
import { TeamCrest } from './TeamCrest';

interface GameHudProps {
  gameMode: GameMode;
  matchState: MatchState;
  mySide: Side | 'both';
  superArmed: boolean;
  onToggleSuper: () => void;
  muted: boolean;
  onToggleMute: () => void;
  paused: boolean;
  onTogglePause: () => void;
  onRestart: () => void;
  onExitToMenu: () => void;
  lobby: RoomLobbySnapshot | null;
  activeEmotes: EmoteEvent[];
  onSendEmote: (text: string) => void;
  onRequestRematch: () => void;
}

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const GameHud: React.FC<GameHudProps> = ({
  gameMode,
  matchState,
  mySide,
  superArmed,
  onToggleSuper,
  muted,
  onToggleMute,
  paused,
  onTogglePause,
  onRestart,
  onExitToMenu,
  lobby,
  activeEmotes,
  onSendEmote,
  onRequestRematch,
}) => {
  const [copied, setCopied] = useState(false);
  const [showEmoteDrawer, setShowEmoteDrawer] = useState(false);

  const homeTeam = TEAMS[matchState.config.homeTeamId];
  const awayTeam = TEAMS[matchState.config.awayTeamId];

  const isMyTurn =
    matchState.phase === 'aiming' &&
    (mySide === 'both' || mySide === matchState.activeSide);

  const activeSuperCharge =
    mySide === 'both'
      ? matchState.superCharge[matchState.activeSide]
      : matchState.superCharge[mySide];

  const canArmSuper = isMyTurn && activeSuperCharge >= 100;

  const inviteUrl =
    lobby && typeof window !== 'undefined'
      ? `${window.location.origin}/?room=${lobby.code}`
      : '';

  const copyInvite = async () => {
    if (!lobby) return;
    const text = `¡Juguemos Fútbol Águila! Únete a mi sala ${lobby.code}: ${inviteUrl}`;
    try {
      await navigator.clipboard.writeText(inviteUrl || lobby.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback copy via prompt-free textarea
      const el = document.createElement('textarea');
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const shareInvite = async () => {
    if (!lobby) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Fútbol Águila Online',
          text: `¡Reta al América! Entra a mi sala (${lobby.code}):`,
          url: inviteUrl,
        });
        return;
      } catch {
        // user cancelled or unavailable, fall back to copy
      }
    }
    void copyInvite();
  };

  const waitingForOpponent =
    gameMode === 'online' && lobby && lobby.status === 'waiting';

  const opponentDisconnected =
    gameMode === 'online' &&
    lobby &&
    lobby.status === 'playing' &&
    ((lobby.mySide === 'home' && lobby.players.away && !lobby.players.away.connected) ||
      (lobby.mySide === 'away' && lobby.players.home && !lobby.players.home.connected));

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2 sm:p-3">
      {/* TOP SCOREBOARD BAR */}
      <header className="flex items-center justify-between gap-1.5 sm:gap-2">
        {/* Room badge on desktop */}
        <div className="pointer-events-auto hidden sm:flex items-center gap-2 min-w-[88px]">
          {lobby && (
            <button
              type="button"
              onClick={() => void copyInvite()}
              title="Copiar enlace de sala"
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0d1a2d]/95 px-3 text-xs font-bold text-yellow-300 transition hover:border-yellow-400"
            >
              <span className="font-mono-tabular tracking-wider">{lobby.code}</span>
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>

        {/* Unified Stadium Scoreboard */}
        <div className="pointer-events-auto mx-auto flex min-w-0 flex-1 max-w-xl items-center justify-between gap-1 rounded-2xl border border-slate-700/90 bg-[#0b1727]/95 px-2 py-1.5 shadow-xl sm:gap-2 sm:px-4 sm:py-2">
          {/* Home Side */}
          <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
            <TeamCrest teamId={homeTeam.id} size={26} className="sm:h-[30px] sm:w-[30px]" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1">
                <span className="truncate text-[11px] font-bold text-white sm:text-sm">
                  {matchState.config.homeName}
                </span>
                {matchState.phase === 'aiming' && matchState.activeSide === 'home' && (
                  <span className="h-2 w-2 shrink-0 rounded-full bg-yellow-400" title="Turno activo" />
                )}
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-yellow-400 transition-all duration-200"
                  style={{ width: `${Math.min(100, matchState.superCharge.home)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Score & Clock */}
          <div className="flex flex-col items-center px-1.5 shrink-0 sm:px-2">
            <div className="flex items-center gap-1.5 font-mono-tabular text-lg font-extrabold leading-none text-white sm:gap-2 sm:text-2xl">
              <span data-testid="score-home">{matchState.score.home}</span>
              <span className="text-slate-500 text-sm sm:text-base">-</span>
              <span data-testid="score-away">{matchState.score.away}</span>
            </div>
            <div className="mt-1 flex items-center gap-1 font-mono-tabular text-[10px] font-semibold leading-none sm:gap-1.5 sm:text-[11px]">
              <span className={matchState.goldenGoal ? 'text-yellow-400' : 'text-slate-300'}>
                {matchState.goldenGoal ? 'GOL ORO' : formatClock(matchState.matchTimeLeft)}
              </span>
              <span className="text-slate-600">·</span>
              <span className={matchState.turnTimeLeft <= 4 ? 'text-red-400' : 'text-emerald-400'}>
                {Math.ceil(matchState.turnTimeLeft)}s
              </span>
            </div>
          </div>

          {/* Away Side */}
          <div className="flex min-w-0 flex-1 items-center justify-end gap-1.5 text-right sm:gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-end gap-1">
                {matchState.phase === 'aiming' && matchState.activeSide === 'away' && (
                  <span className="h-2 w-2 shrink-0 rounded-full bg-sky-400" title="Turno activo" />
                )}
                <span className="truncate text-[11px] font-bold text-white sm:text-sm">
                  {matchState.config.awayName}
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="ml-auto h-full rounded-full bg-sky-400 transition-all duration-200"
                  style={{ width: `${Math.min(100, matchState.superCharge.away)}%` }}
                />
              </div>
            </div>
            <TeamCrest teamId={awayTeam.id} size={26} className="sm:h-[30px] sm:w-[30px]" />
          </div>
        </div>

        {/* Right Utility Icon Buttons */}
        <div className="pointer-events-auto flex items-center gap-1 shrink-0 sm:gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700/90 bg-[#0b1727]/95 text-slate-200 transition hover:border-yellow-400 hover:text-white sm:h-11 sm:w-11"
          >
            {muted ? <VolumeX className="h-4 w-4 text-slate-400 sm:h-5 sm:w-5" /> : <Volume2 className="h-4 w-4 sm:h-5 sm:w-5" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePause();
            }}
            aria-label="Pausa o menú"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700/90 bg-[#0b1727]/95 text-slate-200 transition hover:border-yellow-400 hover:text-white sm:h-11 sm:w-11"
          >
            <Pause className="h-4 w-4 sm:h-5 sm:w-5" />
          </button>
        </div>
      </header>

      {/* FLOATING EMOTES & TURN STATUS */}
      <div className="relative flex flex-1 flex-col items-center justify-center">
        {/* Active Emote Bubbles */}
        {activeEmotes.length > 0 && (
          <div className="absolute top-2 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5">
            {activeEmotes.map((em) => (
              <div
                key={em.id}
                className="rounded-xl border border-yellow-400/50 bg-[#0b1727]/95 px-3 py-1.5 text-xs font-bold text-white shadow-lg"
              >
                <span className="text-yellow-300">{em.senderName}:</span> {em.text}
              </div>
            ))}
          </div>
        )}

        {/* Opponent Disconnected Notice */}
        {opponentDisconnected && (
          <div className="pointer-events-auto rounded-xl border border-amber-500/60 bg-amber-950/95 px-4 py-2 text-xs font-semibold text-amber-200 shadow-lg">
            Tu rival se desconectó momentáneamente. Esperando reconexión...
          </div>
        )}

        {/* GOAL CELEBRATION BANNER */}
        {matchState.phase === 'goal_pause' && matchState.lastGoalBy && (
          <div className="animate-goal-pop flex flex-col items-center rounded-2xl border-2 border-yellow-400 bg-[#081526]/95 px-8 py-5 text-center shadow-2xl">
            <div className="font-display text-4xl font-extrabold tracking-tight text-yellow-400 sm:text-5xl">
              ¡GOOOOL!
            </div>
            <div className="mt-1.5 flex items-center gap-2 text-sm font-bold text-white sm:text-base">
              <TeamCrest
                teamId={
                  matchState.lastGoalBy === 'home'
                    ? matchState.config.homeTeamId
                    : matchState.config.awayTeamId
                }
                size={26}
              />
              <span>
                {matchState.lastGoalBy === 'home'
                  ? matchState.config.homeName
                  : matchState.config.awayName}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM THUMB-ZONE ACTION BAR */}
      <footer className="flex items-end justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-2">
          {/* Emote toggle */}
          <div className="relative">
            {showEmoteDrawer && (
              <div className="absolute bottom-13 left-0 flex flex-wrap gap-1.5 rounded-2xl border border-slate-700 bg-[#0b1727]/95 p-2 shadow-2xl w-64 sm:w-80">
                {QUICK_EMOTES.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => {
                      onSendEmote(em);
                      setShowEmoteDrawer(false);
                    }}
                    className="min-h-[38px] rounded-xl bg-slate-800 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-yellow-400 hover:text-slate-950"
                  >
                    {em}
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => setShowEmoteDrawer((v) => !v)}
              aria-label="Enviar reacción rápida"
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0b1727]/95 px-3 text-xs font-bold text-slate-200 transition hover:border-yellow-400"
            >
              <Smile className="h-4 w-4 text-yellow-400" />
              <span className="hidden sm:inline">Reacciones</span>
            </button>
          </div>

          {lobby && (
            <button
              type="button"
              onClick={() => void shareInvite()}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0b1727]/95 px-3 text-xs font-bold text-slate-200 transition hover:border-yellow-400 sm:hidden"
            >
              <Share2 className="h-4 w-4 text-yellow-400" />
              <span className="font-mono-tabular">{lobby.code}</span>
            </button>
          )}
        </div>

        {/* Turn / Super Tiro Primary Thumb Control */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          <div className="rounded-xl border border-slate-800 bg-[#0b1727]/95 px-2.5 py-2 text-[11px] font-semibold text-slate-200 sm:px-3 sm:text-xs whitespace-nowrap">
            {matchState.phase === 'simulating'
              ? 'En juego...'
              : isMyTurn
                ? 'Tu turno'
                : `Turno rival`}
          </div>

          <button
            type="button"
            disabled={!canArmSuper}
            onClick={onToggleSuper}
            className={`flex min-h-[46px] items-center gap-2 rounded-xl border px-4 text-xs font-extrabold transition sm:text-sm whitespace-nowrap ${
              superArmed && canArmSuper
                ? 'border-yellow-300 bg-yellow-400 text-slate-950 shadow-lg'
                : canArmSuper
                  ? 'border-yellow-400/70 bg-yellow-400/20 text-yellow-300 hover:bg-yellow-400/30'
                  : 'border-slate-700/80 bg-[#0b1727]/90 text-slate-500 cursor-not-allowed'
            }`}
          >
            <Zap className={`h-4 w-4 ${superArmed && canArmSuper ? 'fill-current' : ''}`} />
            <span>
              {superArmed && canArmSuper
                ? 'SUPER TIRO LISTO'
                : canArmSuper
                  ? 'Activar Super Tiro'
                  : `Super ${Math.round(activeSuperCharge)}%`}
            </span>
          </button>
        </div>
      </footer>

      {/* ONLINE WAITING LOBBY OVERLAY */}
      {waitingForOpponent && lobby && (
        <div
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#060f1b]/90 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="waiting-room-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0d1b2e] p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-yellow-400/15">
              <TeamCrest teamId={lobby.players.home?.teamId || 'america'} size={42} />
            </div>
            <h2 id="waiting-room-title" className="mt-4 font-display text-2xl font-extrabold text-white">
              Sala lista para jugar
            </h2>
            <p className="mt-1.5 text-sm text-slate-300">
              Comparte este código o enlace para que se una desde su teléfono:
            </p>

            <div className="mt-5 rounded-2xl border border-yellow-400/40 bg-[#07111e] px-4 py-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Código de Sala
              </div>
              <div
                data-testid="room-code-display"
                className="font-mono-tabular mt-1 text-4xl font-extrabold tracking-[0.22em] text-yellow-400"
              >
                {lobby.code}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => void shareInvite()}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-yellow-400 px-4 text-sm font-extrabold text-slate-950 transition hover:bg-yellow-300"
              >
                <Share2 className="h-4 w-4" />
                <span>Enviar Invitación</span>
              </button>
              <button
                type="button"
                onClick={() => void copyInvite()}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-600 bg-slate-800 px-4 text-sm font-bold text-white transition hover:border-yellow-400"
              >
                {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                <span>{copied ? '¡Enlace copiado!' : 'Copiar Enlace'}</span>
              </button>
            </div>

            <div className="mt-5 text-xs font-medium text-slate-400">
              Esperando a que entre tu rival... El partido iniciará automáticamente.
            </div>

            <button
              type="button"
              onClick={onExitToMenu}
              className="mt-4 min-h-[44px] w-full rounded-xl border border-slate-700 text-xs font-semibold text-slate-300 transition hover:bg-slate-800 hover:text-white"
            >
              Cancelar y volver
            </button>
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {paused && matchState.phase !== 'finished' && !waitingForOpponent && (
        <div
          className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pause-modal-title"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-[#0d1b2e] p-6 text-center shadow-2xl">
            <h2 id="pause-modal-title" className="font-display text-2xl font-extrabold text-white">
              {gameMode === 'online' ? 'Menú del Partido' : 'Partido en Pausa'}
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              {matchState.config.homeName} {matchState.score.home} - {matchState.score.away}{' '}
              {matchState.config.awayName}
            </p>
            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                onClick={onTogglePause}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-yellow-400 font-bold text-slate-950 transition hover:bg-yellow-300"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Continuar</span>
              </button>
              {gameMode !== 'online' && (
                <button
                  type="button"
                  onClick={onRestart}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-slate-600 bg-slate-800 font-bold text-white transition hover:border-yellow-400"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Reiniciar Partido</span>
                </button>
              )}
              <button
                type="button"
                onClick={onExitToMenu}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-transparent font-semibold text-slate-300 transition hover:bg-slate-800 hover:text-white"
              >
                <LogOut className="h-4 w-4" />
                <span>Salir al Menú</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER / VICTORY MODAL */}
      {matchState.phase === 'finished' && (
        <div
          className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gameover-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-yellow-400/50 bg-[#0d1b2e] p-6 text-center shadow-2xl">
            <div className="flex justify-center">
              <TeamCrest
                teamId={
                  matchState.winner === 'home'
                    ? matchState.config.homeTeamId
                    : matchState.config.awayTeamId
                }
                size={60}
              />
            </div>
            <h2 id="gameover-title" className="mt-3 font-display text-2xl font-extrabold text-yellow-400 sm:text-3xl">
              ¡Victoria para{' '}
              {matchState.winner === 'home'
                ? matchState.config.homeName
                : matchState.config.awayName}
              !
            </h2>
            <div className="font-mono-tabular mt-2 text-3xl font-extrabold text-white">
              {matchState.score.home} — {matchState.score.away}
            </div>

            {/* Match Stats */}
            <div className="mt-5 grid grid-cols-3 gap-2 rounded-xl border border-slate-700/80 bg-[#07111e] p-3 text-center">
              <div>
                <div className="text-[11px] font-medium text-slate-400">Tiros</div>
                <div className="font-mono-tabular mt-0.5 text-base font-bold text-white">
                  {matchState.stats.homeShots} - {matchState.stats.awayShots}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-400">Super Tiros</div>
                <div className="font-mono-tabular mt-0.5 text-base font-bold text-yellow-400">
                  {matchState.stats.homeSuperShots} - {matchState.stats.awaySuperShots}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-400">Postes</div>
                <div className="font-mono-tabular mt-0.5 text-base font-bold text-sky-300">
                  {matchState.stats.postHits}
                </div>
              </div>
            </div>

            <div className="mt-5 space-y-2.5">
              {gameMode === 'online' ? (
                <button
                  type="button"
                  data-start="true"
                  onClick={onRequestRematch}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-yellow-400 font-extrabold text-slate-950 transition hover:bg-yellow-300"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>
                    {lobby?.players[lobby.mySide]?.wantsRematch
                      ? 'Esperando confirmación rival...'
                      : 'Pedir Revancha'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  data-start="true"
                  onClick={onRestart}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-yellow-400 font-extrabold text-slate-950 transition hover:bg-yellow-300"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Jugar Revancha</span>
                </button>
              )}

              <button
                type="button"
                onClick={onExitToMenu}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 font-bold text-slate-200 transition hover:bg-slate-700"
              >
                <LogOut className="h-4 w-4" />
                <span>Cambiar Equipos / Menú</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
