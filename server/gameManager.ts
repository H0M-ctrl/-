import crypto from 'node:crypto';
import {
  generateRoomCode,
  normalizeRoomCode,
  resolvePlayersFromBottleAngle,
  sanitizePlayerName,
  TWO_PI,
  validatePlayerName,
  validateRoomCode,
} from '../shared/bottleMath.ts';
import type {
  AvatarId,
  CreateRoomPayload,
  GameMode,
  JoinRoomPayload,
  Player,
  QuestionCategory,
  QuestionItem,
  RoomJoinedAck,
  RoomSettings,
  RoomState,
  VoiceMode,
} from '../shared/types.ts';
import { ALL_CATEGORIES, BUILTIN_QUESTIONS } from './questions.ts';
import { loadStore, saveStore } from './storage.ts';

const VALID_AVATARS = new Set<AvatarId>([
  'crown',
  'moon',
  'bolt',
  'flame',
  'diamond',
  'mask',
  'comet',
  'lotus',
  'falcon',
  'vinyl',
  'compass',
  'sphinx',
]);

const VALID_CATEGORIES = new Set<QuestionCategory>(ALL_CATEGORIES);

interface InternalPlayer extends Player {
  reconnectToken: string;
  socketId: string | null;
}

interface InternalRoom {
  code: string;
  phase: RoomState['phase'];
  roundNumber: number;
  ownerId: string;
  players: InternalPlayer[];
  spin: RoomState['spin'];
  currentQuestion: QuestionItem | null;
  customQuestions: QuestionItem[];
  usedQuestionIds: string[];
  settings: RoomSettings;
  createdAt: number;
  lastActivityAt: number;
  spinTimer?: ReturnType<typeof setTimeout>;
}

function defaultSettings(gameMode: GameMode = 'truth'): RoomSettings {
  return {
    gameMode,
    selectedCategories: [
      'embarrassing',
      'funny',
      'romance',
      'friends',
      'personal',
      'deep',
      'secrets',
      'bold',
      'dares',
    ],
    voiceMode: 'open',
    ownerControlsVoice: true,
    allowAnyPlayerToSpin: true,
    maxPlayers: 12,
    turnTimerSec: 0,
  };
}

export class GameManager {
  private rooms = new Map<string, InternalRoom>();
  private socketToSession = new Map<string, { roomCode: string; playerId: string }>();
  private onRoomUpdated?: (room: RoomState) => void;
  private onPlayerKicked?: (socketId: string, roomCode: string) => void;

  constructor(callbacks?: {
    onRoomUpdated?: (room: RoomState) => void;
    onPlayerKicked?: (socketId: string, roomCode: string) => void;
  }) {
    this.onRoomUpdated = callbacks?.onRoomUpdated;
    this.onPlayerKicked = callbacks?.onPlayerKicked;
  }

  private sanitizeAvatar(avatar: string): AvatarId {
    return VALID_AVATARS.has(avatar as AvatarId) ? (avatar as AvatarId) : 'crown';
  }

  private toPublicRoom(room: InternalRoom): RoomState {
    return {
      code: room.code,
      phase: room.phase,
      roundNumber: room.roundNumber,
      ownerId: room.ownerId,
      players: room.players
        .slice()
        .sort((a, b) => a.seatIndex - b.seatIndex)
        .map(({ reconnectToken: _rt, socketId: _sid, ...p }) => ({ ...p })),
      spin: { ...room.spin },
      currentQuestion: room.currentQuestion ? { ...room.currentQuestion } : null,
      customQuestions: room.customQuestions.map((q) => ({ ...q })),
      usedQuestionIds: [...room.usedQuestionIds],
      settings: {
        ...room.settings,
        selectedCategories: [...room.settings.selectedCategories],
      },
      createdAt: room.createdAt,
    };
  }

  private reindexSeats(room: InternalRoom): void {
    room.players.forEach((p, index) => {
      p.seatIndex = index;
    });
  }

  private pickQuestion(room: InternalRoom, excludeId?: string): QuestionItem {
    const activeCats = new Set(room.settings.selectedCategories);
    const pool = [...room.customQuestions, ...BUILTIN_QUESTIONS].filter((q) => {
      if (room.settings.gameMode === 'truth' && q.type === 'dare') return false;
      if (activeCats.size > 0 && !activeCats.has(q.category)) return false;
      return true;
    });

    const fallbackPool =
      pool.length > 0
        ? pool
        : BUILTIN_QUESTIONS.filter((q) => (room.settings.gameMode === 'truth' ? q.type === 'truth' : true));

    const usedSet = new Set(room.usedQuestionIds);
    let unused = fallbackPool.filter((q) => !usedSet.has(q.id) && q.id !== excludeId);

    if (unused.length === 0) {
      room.usedQuestionIds = excludeId ? [excludeId] : [];
      unused = fallbackPool.filter((q) => q.id !== excludeId);
      if (unused.length === 0) unused = fallbackPool;
    }

    const picked = unused[Math.floor(Math.random() * unused.length)];
    room.usedQuestionIds.push(picked.id);
    if (room.usedQuestionIds.length > 400) {
      room.usedQuestionIds = room.usedQuestionIds.slice(-300);
    }
    return picked;
  }

  getRoomState(code: string): RoomState | null {
    const room = this.rooms.get(normalizeRoomCode(code));
    return room ? this.toPublicRoom(room) : null;
  }

  verifyParticipant(roomCode: string, playerId: string, reconnectToken: string): Player | null {
    const room = this.rooms.get(normalizeRoomCode(roomCode));
    if (!room) return null;
    const player = room.players.find(
      (p) => p.id === playerId && p.reconnectToken === reconnectToken,
    );
    if (!player) return null;
    const { reconnectToken: _rt, socketId: _sid, ...pub } = player;
    return pub;
  }

  getSessionBySocket(socketId: string): { roomCode: string; playerId: string } | undefined {
    return this.socketToSession.get(socketId);
  }

  createRoom(socketId: string, payload: CreateRoomPayload): RoomJoinedAck {
    if (!validatePlayerName(payload.name)) {
      return { ok: false, errorCode: 'INVALID_INPUT', error: 'اسم اللاعب يجب أن يكون من ٢ إلى ٢٢ حرف' };
    }

    const name = sanitizePlayerName(payload.name);
    const avatar = this.sanitizeAvatar(payload.avatar);

    let code = generateRoomCode(6);
    while (this.rooms.has(code)) {
      code = generateRoomCode(6);
    }

    const playerId = crypto.randomUUID();
    const reconnectToken = crypto.randomBytes(24).toString('hex');
    const store = loadStore();
    const savedCustom = store.customQuestionsByRoom[code] ?? [];

    const player: InternalPlayer = {
      id: playerId,
      name,
      avatar,
      isOwner: true,
      isConnected: true,
      micEnabled: false,
      isSpeaking: false,
      audioLevel: 0,
      seatIndex: 0,
      joinedAt: Date.now(),
      reconnectToken,
      socketId,
    };

    const room: InternalRoom = {
      code,
      phase: 'lobby',
      roundNumber: 0,
      ownerId: playerId,
      players: [player],
      spin: {
        spinId: '',
        initiatedBy: '',
        startAngle: Math.PI / 2,
        targetAngle: Math.PI / 2,
        startedAt: 0,
        durationMs: 0,
        isSpinning: false,
        questionerId: null,
        answererId: null,
      },
      currentQuestion: null,
      customQuestions: savedCustom,
      usedQuestionIds: [],
      settings: defaultSettings(payload.gameMode === 'truth_or_dare' ? 'truth_or_dare' : 'truth'),
      createdAt: Date.now(),
      lastActivityAt: Date.now(),
    };

    this.leaveCurrentSocketSession(socketId);
    this.rooms.set(code, room);
    this.socketToSession.set(socketId, { roomCode: code, playerId });

    return {
      ok: true,
      playerId,
      reconnectToken,
      room: this.toPublicRoom(room),
    };
  }

  joinRoom(socketId: string, payload: JoinRoomPayload): RoomJoinedAck {
    if (!validateRoomCode(payload.code)) {
      return { ok: false, errorCode: 'INVALID_INPUT', error: 'كود الغرفة غير صحيح' };
    }
    const code = normalizeRoomCode(payload.code);
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, errorCode: 'ROOM_NOT_FOUND', error: 'الغرفة غير موجودة أو انتهت' };
    }

    // Check reconnect token first
    if (payload.reconnectToken) {
      const existing = room.players.find((p) => p.reconnectToken === payload.reconnectToken);
      if (existing) {
        if (validatePlayerName(payload.name)) {
          existing.name = sanitizePlayerName(payload.name);
        }
        if (payload.avatar) {
          existing.avatar = this.sanitizeAvatar(payload.avatar);
        }
        existing.isConnected = true;
        existing.socketId = socketId;
        room.lastActivityAt = Date.now();
        this.leaveCurrentSocketSession(socketId, code, existing.id);
        this.socketToSession.set(socketId, { roomCode: code, playerId: existing.id });
        const pub = this.toPublicRoom(room);
        this.onRoomUpdated?.(pub);
        return {
          ok: true,
          playerId: existing.id,
          reconnectToken: existing.reconnectToken,
          room: pub,
        };
      }
    }

    if (!validatePlayerName(payload.name)) {
      return { ok: false, errorCode: 'INVALID_INPUT', error: 'اسم اللاعب يجب أن يكون من ٢ إلى ٢٢ حرف' };
    }

    if (room.players.length >= room.settings.maxPlayers) {
      return { ok: false, errorCode: 'ROOM_FULL', error: 'الغرفة مكتملة (الحد الأقصى ١٢ لاعب)' };
    }

    const playerId = crypto.randomUUID();
    const reconnectToken = crypto.randomBytes(24).toString('hex');
    const player: InternalPlayer = {
      id: playerId,
      name: sanitizePlayerName(payload.name),
      avatar: this.sanitizeAvatar(payload.avatar),
      isOwner: false,
      isConnected: true,
      micEnabled: false,
      isSpeaking: false,
      audioLevel: 0,
      seatIndex: room.players.length,
      joinedAt: Date.now(),
      reconnectToken,
      socketId,
    };

    this.leaveCurrentSocketSession(socketId);
    room.players.push(player);
    this.reindexSeats(room);
    room.lastActivityAt = Date.now();
    this.socketToSession.set(socketId, { roomCode: code, playerId });

    const pub = this.toPublicRoom(room);
    this.onRoomUpdated?.(pub);

    return {
      ok: true,
      playerId,
      reconnectToken,
      room: pub,
    };
  }

  private leaveCurrentSocketSession(socketId: string, keepRoom?: string, keepPlayerId?: string): void {
    const prev = this.socketToSession.get(socketId);
    if (!prev) return;
    if (prev.roomCode === keepRoom && prev.playerId === keepPlayerId) return;
    this.leaveRoom(socketId, true);
  }

  handleDisconnect(socketId: string): void {
    const session = this.socketToSession.get(socketId);
    if (!session) return;
    this.socketToSession.delete(socketId);
    const room = this.rooms.get(session.roomCode);
    if (!room) return;
    const player = room.players.find((p) => p.id === session.playerId);
    if (!player) return;
    player.isConnected = false;
    player.isSpeaking = false;
    player.audioLevel = 0;
    player.socketId = null;
    room.lastActivityAt = Date.now();
    this.onRoomUpdated?.(this.toPublicRoom(room));
  }

  leaveRoom(socketId: string, silent = false): void {
    const session = this.socketToSession.get(socketId);
    if (!session) return;
    this.socketToSession.delete(socketId);

    const room = this.rooms.get(session.roomCode);
    if (!room) return;

    const idx = room.players.findIndex((p) => p.id === session.playerId);
    if (idx === -1) return;

    const wasOwner = room.players[idx].isOwner;
    room.players.splice(idx, 1);

    if (room.players.length === 0) {
      if (room.spinTimer) clearTimeout(room.spinTimer);
      this.rooms.delete(room.code);
      return;
    }

    if (wasOwner) {
      const nextOwner = room.players.find((p) => p.isConnected) ?? room.players[0];
      nextOwner.isOwner = true;
      room.ownerId = nextOwner.id;
    }

    if (room.spin.questionerId === session.playerId) room.spin.questionerId = null;
    if (room.spin.answererId === session.playerId) room.spin.answererId = null;

    this.reindexSeats(room);
    if (room.players.length < 2 && room.phase === 'playing') {
      room.phase = 'lobby';
      room.spin.isSpinning = false;
      if (room.spinTimer) clearTimeout(room.spinTimer);
    }
    room.lastActivityAt = Date.now();

    if (!silent) {
      this.onRoomUpdated?.(this.toPublicRoom(room));
    }
  }

  kickPlayer(actorSocketId: string, targetPlayerId: string): { ok: boolean; error?: string } {
    const session = this.socketToSession.get(actorSocketId);
    if (!session) return { ok: false, error: 'غير متصل بغرفة' };
    const room = this.rooms.get(session.roomCode);
    if (!room) return { ok: false, error: 'الغرفة غير موجودة' };
    if (room.ownerId !== session.playerId) {
      return { ok: false, error: 'صلاحية الطرد لمالك الغرفة فقط' };
    }
    if (targetPlayerId === room.ownerId) {
      return { ok: false, error: 'لا يمكن طرد مالك الغرفة' };
    }

    const idx = room.players.findIndex((p) => p.id === targetPlayerId);
    if (idx === -1) return { ok: false, error: 'اللاعب غير موجود' };

    const [removed] = room.players.splice(idx, 1);
    if (removed.socketId) {
      this.socketToSession.delete(removed.socketId);
      this.onPlayerKicked?.(removed.socketId, room.code);
    }

    if (room.spin.questionerId === targetPlayerId) room.spin.questionerId = null;
    if (room.spin.answererId === targetPlayerId) room.spin.answererId = null;
    this.reindexSeats(room);
    if (room.players.length < 2 && room.phase === 'playing') {
      room.phase = 'lobby';
    }
    room.lastActivityAt = Date.now();
    this.onRoomUpdated?.(this.toPublicRoom(room));
    return { ok: true };
  }

  startGame(actorSocketId: string): { ok: boolean; error?: string } {
    const session = this.socketToSession.get(actorSocketId);
    if (!session) return { ok: false, error: 'غير متصل بغرفة' };
    const room = this.rooms.get(session.roomCode);
    if (!room) return { ok: false, error: 'الغرفة غير موجودة' };
    if (room.ownerId !== session.playerId) {
      return { ok: false, error: 'مالك الغرفة فقط يقدر يبدأ اللعبة' };
    }
    if (room.players.length < 2) {
      return { ok: false, error: 'محتاجين لاعبين اتنين على الأقل عشان نبدأ' };
    }

    room.phase = 'playing';
    room.roundNumber = Math.max(1, room.roundNumber);
    room.lastActivityAt = Date.now();
    this.onRoomUpdated?.(this.toPublicRoom(room));
    return { ok: true };
  }

  endGameToLobby(actorSocketId: string): { ok: boolean; error?: string } {
    const session = this.socketToSession.get(actorSocketId);
    if (!session) return { ok: false, error: 'غير متصل بغرفة' };
    const room = this.rooms.get(session.roomCode);
    if (!room) return { ok: false, error: 'الغرفة غير موجودة' };
    if (room.ownerId !== session.playerId) {
      return { ok: false, error: 'مالك الغرفة فقط يقدر ينهي اللعبة' };
    }
    if (room.spinTimer) clearTimeout(room.spinTimer);
    room.phase = 'lobby';
    room.spin.isSpinning = false;
    room.spin.questionerId = null;
    room.spin.answererId = null;
    room.currentQuestion = null;
    room.settings.voiceMode = 'open';
    room.lastActivityAt = Date.now();
    this.onRoomUpdated?.(this.toPublicRoom(room));
    return { ok: true };
  }

  spinBottle(actorSocketId: string): { ok: boolean; error?: string; room?: RoomState } {
    const session = this.socketToSession.get(actorSocketId);
    if (!session) return { ok: false, error: 'غير متصل بغرفة' };
    const room = this.rooms.get(session.roomCode);
    if (!room) return { ok: false, error: 'الغرفة غير موجودة' };
    if (room.phase !== 'playing') return { ok: false, error: 'اللعبة لم تبدأ بعد' };
    if (room.players.length < 2) return { ok: false, error: 'لازم لاعبين على الأقل' };
    if (room.spin.isSpinning) return { ok: false, error: 'الزجاجة بتلف بالفعل' };
    if (!room.settings.allowAnyPlayerToSpin && room.ownerId !== session.playerId) {
      return { ok: false, error: 'المالك فقط مسموح له بلف الزجاجة' };
    }

    const startAngle = room.spin.targetAngle;
    const extraTurns = (5 + Math.random() * 4) * TWO_PI;
    // Pick a landing angle offset from exact sector midpoints so direction is unmistakable
    const sectorSize = TWO_PI / room.players.length;
    const pickedSector = Math.floor(Math.random() * room.players.length);
    const jitter = (Math.random() - 0.5) * sectorSize * 0.48;
    const seatTheta = -Math.PI / 2 + pickedSector * sectorSize + jitter;
    const desiredRotY = -seatTheta;
    const deltaNorm = ((desiredRotY - startAngle) % TWO_PI + TWO_PI) % TWO_PI;
    const targetAngle = startAngle + extraTurns + deltaNorm;
    const durationMs = Math.round(3800 + Math.random() * 1400);
    const startedAt = Date.now();

    // Authoritatively derive questioner & answerer strictly from bottle's final orientation
    const resolved = resolvePlayersFromBottleAngle(targetAngle, room.players);

    room.roundNumber += 1;
    room.currentQuestion = null;
    room.spin = {
      spinId: crypto.randomUUID(),
      initiatedBy: session.playerId,
      startAngle,
      targetAngle,
      startedAt,
      durationMs,
      isSpinning: true,
      questionerId: resolved.questionerId,
      answererId: resolved.answererId,
    };
    room.lastActivityAt = Date.now();

    if (room.spinTimer) clearTimeout(room.spinTimer);
    room.spinTimer = setTimeout(() => {
      this.finalizeSpin(room.code, room.spin.spinId);
    }, durationMs);

    const pub = this.toPublicRoom(room);
    this.onRoomUpdated?.(pub);
    return { ok: true, room: pub };
  }

  finalizeSpin(roomCode: string, spinId: string): void {
    const room = this.rooms.get(roomCode);
    if (!room || room.spin.spinId !== spinId || !room.spin.isSpinning) return;

    const resolved = resolvePlayersFromBottleAngle(room.spin.targetAngle, room.players);
    room.spin.isSpinning = false;
    room.spin.questionerId = resolved.questionerId;
    room.spin.answererId = resolved.answererId;
    room.currentQuestion = this.pickQuestion(room);
    if (room.settings.ownerControlsVoice && room.settings.voiceMode === 'open') {
      room.settings.voiceMode = 'question';
    }
    room.lastActivityAt = Date.now();
    this.onRoomUpdated?.(this.toPublicRoom(room));
  }

  changeQuestion(actorSocketId: string): { ok: boolean; error?: string } {
    const session = this.socketToSession.get(actorSocketId);
    if (!session) return { ok: false, error: 'غير متصل بغرفة' };
    const room = this.rooms.get(session.roomCode);
    if (!room || room.phase !== 'playing') return { ok: false, error: 'اللعبة غير نشطة' };
    if (room.spin.isSpinning) return { ok: false, error: 'استنى الزجاجة تقف الأول' };

    const canAct =
      session.playerId === room.ownerId ||
      session.playerId === room.spin.questionerId ||
      session.playerId === room.spin.answererId;
    if (!canAct) {
      return { ok: false, error: 'فقط السائل أو المجيب أو مالك الغرفة يقدر يغير السؤال' };
    }

    room.currentQuestion = this.pickQuestion(room, room.currentQuestion?.id);
    room.lastActivityAt = Date.now();
    this.onRoomUpdated?.(this.toPublicRoom(room));
    return { ok: true };
  }

  nextRound(actorSocketId: string): { ok: boolean; error?: string } {
    const session = this.socketToSession.get(actorSocketId);
    if (!session) return { ok: false, error: 'غير متصل بغرفة' };
    const room = this.rooms.get(session.roomCode);
    if (!room || room.phase !== 'playing') return { ok: false, error: 'اللعبة غير نشطة' };

    room.currentQuestion = null;
    room.spin.questionerId = null;
    room.spin.answererId = null;
    room.settings.voiceMode = 'open';
    room.lastActivityAt = Date.now();
    this.onRoomUpdated?.(this.toPublicRoom(room));
    return { ok: true };
  }

  setVoiceMode(actorSocketId: string, mode: VoiceMode): { ok: boolean; error?: string } {
    const session = this.socketToSession.get(actorSocketId);
    if (!session) return { ok: false, error: 'غير متصل بغرفة' };
    const room = this.rooms.get(session.roomCode);
    if (!room) return { ok: false, error: 'الغرفة غير موجودة' };
    if (room.ownerId !== session.playerId) {
      return { ok: false, error: 'مالك الغرفة فقط يتحكم في وضع الصوت' };
    }
    if (!['open', 'question', 'answer', 'discussion'].includes(mode)) {
      return { ok: false, error: 'وضع صوت غير صالح' };
    }
    room.settings.voiceMode = mode;
    room.lastActivityAt = Date.now();
    this.onRoomUpdated?.(this.toPublicRoom(room));
    return { ok: true };
  }

  updateSettings(actorSocketId: string, patch: Partial<RoomSettings>): { ok: boolean; error?: string } {
    const session = this.socketToSession.get(actorSocketId);
    if (!session) return { ok: false, error: 'غير متصل بغرفة' };
    const room = this.rooms.get(session.roomCode);
    if (!room) return { ok: false, error: 'الغرفة غير موجودة' };
    if (room.ownerId !== session.playerId) {
      return { ok: false, error: 'مالك الغرفة فقط يقدر يعدل الإعدادات' };
    }

    if (patch.gameMode === 'truth' || patch.gameMode === 'truth_or_dare') {
      room.settings.gameMode = patch.gameMode;
    }
    if (Array.isArray(patch.selectedCategories)) {
      const valid = patch.selectedCategories.filter((c) => VALID_CATEGORIES.has(c));
      if (valid.length > 0) room.settings.selectedCategories = Array.from(new Set(valid));
    }
    if (typeof patch.ownerControlsVoice === 'boolean') {
      room.settings.ownerControlsVoice = patch.ownerControlsVoice;
    }
    if (typeof patch.allowAnyPlayerToSpin === 'boolean') {
      room.settings.allowAnyPlayerToSpin = patch.allowAnyPlayerToSpin;
    }
    if (patch.voiceMode && ['open', 'question', 'answer', 'discussion'].includes(patch.voiceMode)) {
      room.settings.voiceMode = patch.voiceMode;
    }
    room.lastActivityAt = Date.now();
    this.onRoomUpdated?.(this.toPublicRoom(room));
    return { ok: true };
  }

  addCustomQuestion(
    actorSocketId: string,
    input: { textAr: string; textEn?: string; category: QuestionCategory; type: 'truth' | 'dare' },
  ): { ok: boolean; error?: string } {
    const session = this.socketToSession.get(actorSocketId);
    if (!session) return { ok: false, error: 'غير متصل بغرفة' };
    const room = this.rooms.get(session.roomCode);
    if (!room) return { ok: false, error: 'الغرفة غير موجودة' };

    const cleaned = input.textAr.replace(/\s+/g, ' ').trim();
    if (cleaned.length < 5 || cleaned.length > 220) {
      return { ok: false, error: 'السؤال لازم يكون بين ٥ و ٢٢٠ حرف' };
    }
    const category = VALID_CATEGORIES.has(input.category) ? input.category : 'friends';
    const type = input.type === 'dare' ? 'dare' : 'truth';
    const player = room.players.find((p) => p.id === session.playerId);

    const item: QuestionItem = {
      id: `custom-${crypto.randomUUID().slice(0, 8)}`,
      category,
      type,
      textAr: cleaned,
      textEn: input.textEn?.trim() || cleaned,
      isCustom: true,
      addedBy: player?.name ?? 'Player',
    };

    room.customQuestions.unshift(item);
    if (room.customQuestions.length > 100) room.customQuestions.length = 100;

    const store = loadStore();
    store.customQuestionsByRoom[room.code] = room.customQuestions;
    saveStore(store);

    room.lastActivityAt = Date.now();
    this.onRoomUpdated?.(this.toPublicRoom(room));
    return { ok: true };
  }

  removeCustomQuestion(actorSocketId: string, questionId: string): { ok: boolean; error?: string } {
    const session = this.socketToSession.get(actorSocketId);
    if (!session) return { ok: false, error: 'غير متصل بغرفة' };
    const room = this.rooms.get(session.roomCode);
    if (!room) return { ok: false, error: 'الغرفة غير موجودة' };
    if (room.ownerId !== session.playerId) {
      return { ok: false, error: 'مالك الغرفة فقط يقدر يمسح أسئلة مخصصة' };
    }

    room.customQuestions = room.customQuestions.filter((q) => q.id !== questionId);
    const store = loadStore();
    store.customQuestionsByRoom[room.code] = room.customQuestions;
    saveStore(store);

    room.lastActivityAt = Date.now();
    this.onRoomUpdated?.(this.toPublicRoom(room));
    return { ok: true };
  }

  updateMicState(
    socketId: string,
    patch: { micEnabled?: boolean; isSpeaking?: boolean; audioLevel?: number },
  ): void {
    const session = this.socketToSession.get(socketId);
    if (!session) return;
    const room = this.rooms.get(session.roomCode);
    if (!room) return;
    const player = room.players.find((p) => p.id === session.playerId);
    if (!player) return;

    if (typeof patch.micEnabled === 'boolean') player.micEnabled = patch.micEnabled;
    if (typeof patch.isSpeaking === 'boolean') player.isSpeaking = patch.isSpeaking;
    if (typeof patch.audioLevel === 'number') {
      player.audioLevel = Math.max(0, Math.min(1, patch.audioLevel));
    }
    this.onRoomUpdated?.(this.toPublicRoom(room));
  }

  cleanupStaleRooms(maxIdleMs = 1000 * 60 * 90): void {
    const now = Date.now();
    for (const [code, room] of this.rooms.entries()) {
      const anyConnected = room.players.some((p) => p.isConnected);
      if (!anyConnected && now - room.lastActivityAt > maxIdleMs) {
        if (room.spinTimer) clearTimeout(room.spinTimer);
        this.rooms.delete(code);
      }
    }
  }
}
