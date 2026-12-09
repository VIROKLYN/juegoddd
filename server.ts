import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';
import { applyShot, createMatchState, stepMatchPhysics } from './src/game/physics.ts';
import type { ClientWsMessage, RoomPlayerInfo, ServerWsMessage } from './src/game/protocol.ts';
import type { MatchConfig, MatchRuleMode, MatchState, PhysicsEvent, Side } from './src/game/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface RoomRecord {
  code: string;
  ruleMode: MatchRuleMode;
  status: 'waiting' | 'playing';
  players: {
    home: (RoomPlayerInfo & { ws: WebSocket | null }) | null;
    away: (RoomPlayerInfo & { ws: WebSocket | null }) | null;
  };
  state: MatchState | null;
  lastActivityAt: number;
  tickCount: number;
}

const rooms = new Map<string, RoomRecord>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  do {
    code = '';
    for (let i = 0; i < 5; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
  } while (rooms.has(code));
  return code;
}

function sendJson(ws: WebSocket | null | undefined, msg: ServerWsMessage): void {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function sanitizePlayer(p: (RoomPlayerInfo & { ws: WebSocket | null }) | null): RoomPlayerInfo | null {
  if (!p) return null;
  return {
    name: p.name,
    teamId: p.teamId,
    formation: p.formation,
    connected: p.connected,
    wantsRematch: !!p.wantsRematch,
  };
}

function broadcastRoom(room: RoomRecord, msg: ServerWsMessage, excludeSide?: Side): void {
  if (excludeSide !== 'home') sendJson(room.players.home?.ws, msg);
  if (excludeSide !== 'away') sendJson(room.players.away?.ws, msg);
}

function buildMatchConfig(room: RoomRecord): MatchConfig {
  const home = room.players.home!;
  const away = room.players.away!;
  // Avoid identical jerseys if both pick America primary
  let awayTeamId = away.teamId;
  if (awayTeamId === home.teamId && home.teamId === 'america') {
    awayTeamId = 'america_away';
  }
  return {
    homeTeamId: home.teamId,
    awayTeamId,
    homeFormation: home.formation,
    awayFormation: away.formation,
    ruleMode: room.ruleMode,
    homeName: home.name,
    awayName: away.name,
  };
}

function detachClientFromCurrentRoom(ws: WebSocket, meta: { roomCode: string | null; side: Side | null }): void {
  if (!meta.roomCode || !meta.side) return;
  const room = rooms.get(meta.roomCode);
  if (!room) {
    meta.roomCode = null;
    meta.side = null;
    return;
  }

  const slot = room.players[meta.side];
  if (slot && slot.ws === ws) {
    slot.ws = null;
    slot.connected = false;
    room.lastActivityAt = Date.now();
    broadcastRoom(room, {
      type: 'room:updated',
      lobby: {
        code: room.code,
        players: {
          home: sanitizePlayer(room.players.home),
          away: sanitizePlayer(room.players.away),
        },
        ruleMode: room.ruleMode,
        status: room.status,
      },
    });
  }

  meta.roomCode = null;
  meta.side = null;
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const clientMeta: { roomCode: string | null; side: Side | null } = {
      roomCode: null,
      side: null,
    };

    ws.on('message', (raw) => {
      let msg: ClientWsMessage;
      try {
        msg = JSON.parse(raw.toString()) as ClientWsMessage;
      } catch {
        return;
      }

      if (msg.type === 'room:create') {
        detachClientFromCurrentRoom(ws, clientMeta);
        const code = generateRoomCode();
        const safeName = (msg.playerName || 'Jugador 1').trim().slice(0, 18) || 'Jugador 1';
        const room: RoomRecord = {
          code,
          ruleMode: msg.ruleMode || 'clasico',
          status: 'waiting',
          players: {
            home: {
              name: safeName,
              teamId: msg.teamId || 'america',
              formation: msg.formation || '1-2-2',
              connected: true,
              wantsRematch: false,
              ws,
            },
            away: null,
          },
          state: null,
          lastActivityAt: Date.now(),
          tickCount: 0,
        };
        rooms.set(code, room);
        clientMeta.roomCode = code;
        clientMeta.side = 'home';

        sendJson(ws, {
          type: 'room:joined',
          lobby: {
            code,
            mySide: 'home',
            players: {
              home: sanitizePlayer(room.players.home),
              away: null,
            },
            ruleMode: room.ruleMode,
            status: 'waiting',
          },
          state: null,
        });
        return;
      }

      if (msg.type === 'room:join') {
        const cleanCode = (msg.code || '').trim().toUpperCase();
        const room = rooms.get(cleanCode);
        if (!room) {
          sendJson(ws, {
            type: 'room:error',
            message: 'Sala no encontrada. Revisa el código e inténtalo de nuevo.',
          });
          return;
        }
        if (room.players.away && room.players.away.connected) {
          sendJson(ws, {
            type: 'room:error',
            message: 'Esta sala ya tiene dos jugadores conectados.',
          });
          return;
        }

        detachClientFromCurrentRoom(ws, clientMeta);
        const safeName = (msg.playerName || 'Jugador 2').trim().slice(0, 18) || 'Jugador 2';

        room.players.away = {
          name: safeName,
          teamId: msg.teamId || 'chivas',
          formation: msg.formation || '1-2-2',
          connected: true,
          wantsRematch: false,
          ws,
        };
        room.status = 'playing';
        room.lastActivityAt = Date.now();

        const config = buildMatchConfig(room);
        room.state = createMatchState(config, 'home');

        clientMeta.roomCode = cleanCode;
        clientMeta.side = 'away';

        sendJson(ws, {
          type: 'room:joined',
          lobby: {
            code: cleanCode,
            mySide: 'away',
            players: {
              home: sanitizePlayer(room.players.home),
              away: sanitizePlayer(room.players.away),
            },
            ruleMode: room.ruleMode,
            status: 'playing',
          },
          state: room.state,
        });

        broadcastRoom(room, {
          type: 'room:updated',
          lobby: {
            code: cleanCode,
            players: {
              home: sanitizePlayer(room.players.home),
              away: sanitizePlayer(room.players.away),
            },
            ruleMode: room.ruleMode,
            status: 'playing',
          },
        });

        broadcastRoom(room, {
          type: 'game:started',
          config,
          state: room.state,
        });
        return;
      }

      if (msg.type === 'room:rejoin') {
        const cleanCode = (msg.code || '').trim().toUpperCase();
        const room = rooms.get(cleanCode);
        if (!room) {
          sendJson(ws, { type: 'room:error', message: 'La sala expiró.' });
          return;
        }
        const slot = room.players[msg.side];
        if (!slot) {
          sendJson(ws, { type: 'room:error', message: 'Espacio de jugador no disponible.' });
          return;
        }
        slot.ws = ws;
        slot.connected = true;
        room.lastActivityAt = Date.now();
        clientMeta.roomCode = cleanCode;
        clientMeta.side = msg.side;

        sendJson(ws, {
          type: 'room:joined',
          lobby: {
            code: cleanCode,
            mySide: msg.side,
            players: {
              home: sanitizePlayer(room.players.home),
              away: sanitizePlayer(room.players.away),
            },
            ruleMode: room.ruleMode,
            status: room.status,
          },
          state: room.state,
        });

        broadcastRoom(room, {
          type: 'room:updated',
          lobby: {
            code: cleanCode,
            players: {
              home: sanitizePlayer(room.players.home),
              away: sanitizePlayer(room.players.away),
            },
            ruleMode: room.ruleMode,
            status: room.status,
          },
        });
        return;
      }

      if (msg.type === 'room:leave') {
        const prevCode = clientMeta.roomCode;
        detachClientFromCurrentRoom(ws, clientMeta);
        if (prevCode) {
          const room = rooms.get(prevCode);
          if (room && !room.players.home?.connected && !room.players.away?.connected) {
            rooms.delete(prevCode);
          }
        }
        return;
      }

      if (!clientMeta.roomCode || !clientMeta.side) return;
      const room = rooms.get(clientMeta.roomCode);
      if (!room) return;
      room.lastActivityAt = Date.now();

      if (msg.type === 'game:aim') {
        if (!room.state || room.state.phase !== 'aiming' || room.state.activeSide !== clientMeta.side) {
          return;
        }
        broadcastRoom(
          room,
          {
            type: 'game:aim_remote',
            side: clientMeta.side,
            aim: msg.aim,
          },
          clientMeta.side
        );
        return;
      }

      if (msg.type === 'game:shoot') {
        if (!room.state || room.state.activeSide !== clientMeta.side) return;
        const ok = applyShot(room.state, msg.discId, msg.pullX, msg.pullY, msg.useSuper);
        if (ok) {
          broadcastRoom(room, { type: 'game:aim_remote', side: clientMeta.side, aim: null });
          broadcastRoom(room, { type: 'game:state', state: room.state });
        }
        return;
      }

      if (msg.type === 'game:emote') {
        const sender = room.players[clientMeta.side];
        if (!sender) return;
        const text = (msg.text || '').trim().slice(0, 32);
        if (!text) return;
        broadcastRoom(room, {
          type: 'game:emote',
          emote: {
            id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            side: clientMeta.side,
            senderName: sender.name,
            text,
            timestamp: Date.now(),
          },
        });
        return;
      }

      if (msg.type === 'game:rematch') {
        const player = room.players[clientMeta.side];
        if (!player || !room.players.home || !room.players.away) return;
        player.wantsRematch = true;

        if (room.players.home.wantsRematch && room.players.away.wantsRematch) {
          room.players.home.wantsRematch = false;
          room.players.away.wantsRematch = false;
          const config = buildMatchConfig(room);
          room.state = createMatchState(config, Math.random() < 0.5 ? 'home' : 'away');
          broadcastRoom(room, {
            type: 'room:updated',
            lobby: {
              code: room.code,
              players: {
                home: sanitizePlayer(room.players.home),
                away: sanitizePlayer(room.players.away),
              },
              ruleMode: room.ruleMode,
              status: 'playing',
            },
          });
          broadcastRoom(room, {
            type: 'game:started',
            config,
            state: room.state,
          });
        } else {
          broadcastRoom(room, {
            type: 'room:updated',
            lobby: {
              code: room.code,
              players: {
                home: sanitizePlayer(room.players.home),
                away: sanitizePlayer(room.players.away),
              },
              ruleMode: room.ruleMode,
              status: room.status,
            },
          });
        }
      }
    });

    ws.on('close', () => {
      detachClientFromCurrentRoom(ws, clientMeta);
    });
  });

  // Authoritative 60Hz simulation loop for active online rooms
  const DT = 1 / 60;
  setInterval(() => {
    const now = Date.now();
    for (const [code, room] of rooms.entries()) {
      // Expire idle rooms after 15 minutes with nobody connected
      if (!room.players.home?.connected && !room.players.away?.connected && now - room.lastActivityAt > 120_000) {
        rooms.delete(code);
        continue;
      }

      if (room.status !== 'playing' || !room.state) continue;
      if (room.state.phase === 'finished') continue;

      const prevPhase = room.state.phase;
      const prevTurn = room.state.activeSide;
      const events: PhysicsEvent[] = stepMatchPhysics(room.state, DT);
      room.tickCount += 1;

      const phaseChanged = room.state.phase !== prevPhase || room.state.activeSide !== prevTurn;
      const hasImportantEvents = events.length > 0;

      if (
        phaseChanged ||
        hasImportantEvents ||
        (room.state.phase === 'simulating' && room.tickCount % 2 === 0) ||
        (room.state.phase === 'aiming' && room.tickCount % 30 === 0)
      ) {
        broadcastRoom(room, {
          type: 'game:state',
          state: room.state,
          events: hasImportantEvents ? events : undefined,
        });
      }
    }
  }, 1000 / 60);

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`Fútbol Águila server running on http://0.0.0.0:${port}`);
  });
}

startServer();
