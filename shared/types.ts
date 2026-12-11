export type LanguageCode = 'ar' | 'en';

export type QuestionCategory =
  | 'embarrassing'
  | 'funny'
  | 'romance'
  | 'friends'
  | 'personal'
  | 'deep'
  | 'secrets'
  | 'bold'
  | 'dares';

export type GameMode = 'truth' | 'truth_or_dare';

export type VoiceMode = 'open' | 'question' | 'answer' | 'discussion';

export type RoomPhase = 'lobby' | 'playing';

export type AvatarId =
  | 'crown'
  | 'moon'
  | 'bolt'
  | 'flame'
  | 'diamond'
  | 'mask'
  | 'comet'
  | 'lotus'
  | 'falcon'
  | 'vinyl'
  | 'compass'
  | 'sphinx';

export interface QuestionItem {
  id: string;
  category: QuestionCategory;
  type: 'truth' | 'dare';
  textAr: string;
  textEn: string;
  isCustom?: boolean;
  addedBy?: string;
}

export interface Player {
  id: string;
  name: string;
  avatar: AvatarId;
  isOwner: boolean;
  isConnected: boolean;
  micEnabled: boolean;
  isSpeaking: boolean;
  audioLevel: number;
  seatIndex: number;
  joinedAt: number;
}

export interface SpinState {
  spinId: string;
  initiatedBy: string;
  startAngle: number;
  targetAngle: number;
  startedAt: number;
  durationMs: number;
  isSpinning: boolean;
  questionerId: string | null;
  answererId: string | null;
}

export interface RoomSettings {
  gameMode: GameMode;
  selectedCategories: QuestionCategory[];
  voiceMode: VoiceMode;
  ownerControlsVoice: boolean;
  allowAnyPlayerToSpin: boolean;
  maxPlayers: number;
  turnTimerSec: number;
}

export interface RoomState {
  code: string;
  phase: RoomPhase;
  roundNumber: number;
  ownerId: string;
  players: Player[];
  spin: SpinState;
  currentQuestion: QuestionItem | null;
  customQuestions: QuestionItem[];
  usedQuestionIds: string[];
  settings: RoomSettings;
  createdAt: number;
}

export interface JoinRoomPayload {
  code: string;
  name: string;
  avatar: AvatarId;
  reconnectToken?: string;
}

export interface CreateRoomPayload {
  name: string;
  avatar: AvatarId;
  gameMode?: GameMode;
}

export interface RoomJoinedAck {
  ok: boolean;
  error?: string;
  errorCode?: 'ROOM_NOT_FOUND' | 'ROOM_FULL' | 'INVALID_INPUT' | 'RATE_LIMITED' | 'KICKED';
  playerId?: string;
  reconnectToken?: string;
  room?: RoomState;
}
