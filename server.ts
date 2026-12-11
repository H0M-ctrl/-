import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { Server as SocketIOServer } from 'socket.io';
import { GameManager } from './server/gameManager.ts';
import { createLiveKitParticipantToken, isLiveKitConfigured } from './server/livekit.ts';
import { canPlayerSpeak, normalizeRoomCode } from './shared/bottleMath.ts';
import type { CreateRoomPayload, JoinRoomPayload, QuestionCategory, RoomSettings, VoiceMode } from './shared/types.ts';

const PORT = Number(process.env.PORT) || 3000;
const DIST_INDEX = path.resolve(process.cwd(), 'dist', 'index.html');
const IS_PROD =
  process.env.NODE_ENV === 'production' ||
  Boolean(process.env.K_SERVICE) ||
  (process.env.npm_lifecycle_event === 'start' && fs.existsSync(DIST_INDEX));

// Simple sliding-window rate limiter per IP / socket
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= maxRequests) return false;
  bucket.count += 1;
  return true;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  const server = http.createServer(app);
  const io = new SocketIOServer(server, {
    cors: {
      origin: true,
      methods: ['GET', 'POST'],
    },
    pingInterval: 15000,
    pingTimeout: 25000,
  });

  const gameManager = new GameManager({
    onRoomUpdated: (room) => {
      io.to(room.code).emit('room:state', room);
    },
    onPlayerKicked: (socketId, roomCode) => {
      const sock = io.sockets.sockets.get(socketId);
      if (sock) {
        sock.leave(roomCode);
        sock.emit('room:kicked', { code: roomCode });
      }
    },
  });

  setInterval(() => {
    gameManager.cleanupStaleRooms();
  }, 60_000).unref();

  // REST API routes
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      livekitConfigured: isLiveKitConfigured(),
    });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = normalizeRoomCode(String(req.params.code || ''));
    const room = gameManager.getRoomState(code);
    if (!room) {
      res.status(404).json({ ok: false, error: 'الغرفة غير موجودة' });
      return;
    }
    res.json({
      ok: true,
      code: room.code,
      playerCount: room.players.length,
      maxPlayers: room.settings.maxPlayers,
      phase: room.phase,
    });
  });

  app.post('/api/livekit/token', async (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`lk:${ip}`, 30, 60_000)) {
      res.status(429).json({ ok: false, error: 'طلبات كثيرة، حاول بعد لحظات' });
      return;
    }

    const { roomCode, playerId, reconnectToken } = req.body ?? {};
    if (
      typeof roomCode !== 'string' ||
      typeof playerId !== 'string' ||
      typeof reconnectToken !== 'string'
    ) {
      res.status(400).json({ ok: false, error: 'بيانات غير مكتملة' });
      return;
    }

    const normalizedCode = normalizeRoomCode(roomCode);
    const participant = gameManager.verifyParticipant(normalizedCode, playerId, reconnectToken);
    if (!participant) {
      res.status(403).json({ ok: false, error: 'غير مصرح بالدخول للغرفة' });
      return;
    }

    const room = gameManager.getRoomState(normalizedCode);
    const canPublish = room ? canPlayerSpeak(participant.id, room) : true;

    try {
      const result = await createLiveKitParticipantToken({
        roomCode: normalizedCode,
        playerId: participant.id,
        playerName: participant.name,
        canPublish,
      });
      res.json({ ok: true, ...result });
    } catch {
      res.status(500).json({ ok: false, error: 'تعذر إنشاء تصريح الصوت' });
    }
  });

  // Socket.IO authoritative multiplayer & WebRTC signaling
  io.on('connection', (socket) => {
    const ip = socket.handshake.address || socket.id;

    socket.on('room:create', (payload: CreateRoomPayload, ack?: (res: unknown) => void) => {
      if (!checkRateLimit(`create:${ip}`, 15, 60_000)) {
        ack?.({ ok: false, errorCode: 'RATE_LIMITED', error: 'انتظر لحظة قبل إنشاء غرفة جديدة' });
        return;
      }
      const res = gameManager.createRoom(socket.id, payload ?? ({} as CreateRoomPayload));
      if (res.ok && res.room) {
        socket.join(res.room.code);
      }
      ack?.(res);
    });

    socket.on('room:join', (payload: JoinRoomPayload, ack?: (res: unknown) => void) => {
      if (!checkRateLimit(`join:${ip}`, 30, 60_000)) {
        ack?.({ ok: false, errorCode: 'RATE_LIMITED', error: 'محاولات دخول كثيرة، انتظر قليلاً' });
        return;
      }
      const res = gameManager.joinRoom(socket.id, payload ?? ({} as JoinRoomPayload));
      if (res.ok && res.room) {
        socket.join(res.room.code);
      }
      ack?.(res);
    });

    socket.on('room:leave', () => {
      const session = gameManager.getSessionBySocket(socket.id);
      if (session) socket.leave(session.roomCode);
      gameManager.leaveRoom(socket.id);
    });

    socket.on('room:kick', (targetPlayerId: string, ack?: (res: unknown) => void) => {
      if (typeof targetPlayerId !== 'string') return;
      ack?.(gameManager.kickPlayer(socket.id, targetPlayerId));
    });

    socket.on('game:start', (ack?: (res: unknown) => void) => {
      ack?.(gameManager.startGame(socket.id));
    });

    socket.on('game:end', (ack?: (res: unknown) => void) => {
      ack?.(gameManager.endGameToLobby(socket.id));
    });

    socket.on('game:spin', (ack?: (res: unknown) => void) => {
      if (!checkRateLimit(`spin:${socket.id}`, 20, 60_000)) {
        ack?.({ ok: false, error: 'هدّي اللعب شوية!' });
        return;
      }
      ack?.(gameManager.spinBottle(socket.id));
    });

    socket.on('game:change-question', (ack?: (res: unknown) => void) => {
      ack?.(gameManager.changeQuestion(socket.id));
    });

    socket.on('game:next-round', (ack?: (res: unknown) => void) => {
      ack?.(gameManager.nextRound(socket.id));
    });

    socket.on('room:voice-mode', (mode: VoiceMode, ack?: (res: unknown) => void) => {
      ack?.(gameManager.setVoiceMode(socket.id, mode));
    });

    socket.on('room:settings', (patch: Partial<RoomSettings>, ack?: (res: unknown) => void) => {
      ack?.(gameManager.updateSettings(socket.id, patch ?? {}));
    });

    socket.on(
      'question:add',
      (
        input: { textAr: string; textEn?: string; category: QuestionCategory; type: 'truth' | 'dare' },
        ack?: (res: unknown) => void,
      ) => {
        if (!checkRateLimit(`qadd:${socket.id}`, 25, 60_000)) {
          ack?.({ ok: false, error: 'تم إضافة أسئلة كثيرة بسرعة' });
          return;
        }
        ack?.(gameManager.addCustomQuestion(socket.id, input));
      },
    );

    socket.on('question:remove', (questionId: string, ack?: (res: unknown) => void) => {
      if (typeof questionId !== 'string') return;
      ack?.(gameManager.removeCustomQuestion(socket.id, questionId));
    });

    socket.on(
      'voice:mic-state',
      (patch: { micEnabled?: boolean; isSpeaking?: boolean; audioLevel?: number }) => {
        gameManager.updateMicState(socket.id, patch ?? {});
      },
    );

    // WebRTC P2P Mesh signaling (used automatically when LiveKit keys are not set)
    socket.on('webrtc:ready', () => {
      const session = gameManager.getSessionBySocket(socket.id);
      if (!session) return;
      socket.to(session.roomCode).emit('webrtc:peer-ready', {
        fromPlayerId: session.playerId,
      });
    });

    socket.on(
      'webrtc:signal',
      (payload: { targetPlayerId: string; signalType: 'offer' | 'answer' | 'ice'; data: unknown }) => {
        const session = gameManager.getSessionBySocket(socket.id);
        if (!session || !payload || typeof payload.targetPlayerId !== 'string') return;
        const room = gameManager.getRoomState(session.roomCode);
        if (!room) return;
        const targetExists = room.players.some((p) => p.id === payload.targetPlayerId);
        if (!targetExists) return;

        io.to(session.roomCode).emit('webrtc:signal', {
          fromPlayerId: session.playerId,
          targetPlayerId: payload.targetPlayerId,
          signalType: payload.signalType,
          data: payload.data,
        });
      },
    );

    socket.on('disconnect', () => {
      gameManager.handleDisconnect(socket.id);
    });
  });

  // Frontend serving (Vite dev middleware in dev, dist/ in production)
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`H0M SPIN & TRUTH server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start H0M SPIN & TRUTH server:', err);
  process.exit(1);
});
