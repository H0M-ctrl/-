import type { Player, RoomState } from './types.ts';

export const TWO_PI = Math.PI * 2;

export function normalizeAngle(angle: number): number {
  let a = angle % TWO_PI;
  if (a < 0) a += TWO_PI;
  return a;
}

export function angularDistance(a: number, b: number): number {
  const diff = Math.abs(normalizeAngle(a) - normalizeAngle(b));
  return Math.min(diff, TWO_PI - diff);
}

/**
 * Polar angle (radians) around the circular table on the XZ plane.
 * Seat 0 is at the top (-PI / 2), moving clockwise.
 * Screen mapping: x = cos(theta), y = sin(theta).
 * Three.js bottle rotation.y = -theta points the bottle mouth (+X local) toward theta.
 */
export function computeSeatAngle(seatIndex: number, totalPlayers: number): number {
  if (totalPlayers <= 0) return -Math.PI / 2;
  return normalizeAngle(-Math.PI / 2 + (TWO_PI * seatIndex) / totalPlayers);
}

export function getMouthWorldAngle(bottleRotationY: number): number {
  return normalizeAngle(-bottleRotationY);
}

export function getBottomWorldAngle(bottleRotationY: number): number {
  return normalizeAngle(-bottleRotationY + Math.PI);
}

/**
 * Authoritatively derives BOTH the answerer (pointed to by bottle MOUTH / front)
 * and the questioner (pointed to by bottle BOTTOM / back) strictly from the
 * bottle's final resting Y rotation angle.
 */
export function resolvePlayersFromBottleAngle(
  bottleRotationY: number,
  players: Pick<Player, 'id' | 'seatIndex'>[],
): { questionerId: string | null; answererId: string | null; mouthTheta: number; bottomTheta: number } {
  const mouthTheta = getMouthWorldAngle(bottleRotationY);
  const bottomTheta = getBottomWorldAngle(bottleRotationY);

  if (players.length === 0) {
    return { questionerId: null, answererId: null, mouthTheta, bottomTheta };
  }

  const ordered = [...players].sort((a, b) => a.seatIndex - b.seatIndex);
  const count = ordered.length;

  if (count === 1) {
    return {
      questionerId: ordered[0].id,
      answererId: ordered[0].id,
      mouthTheta,
      bottomTheta,
    };
  }

  let bestMouthIdx = 0;
  let bestMouthDist = Infinity;
  for (let i = 0; i < count; i++) {
    const seatTheta = computeSeatAngle(i, count);
    const d = angularDistance(mouthTheta, seatTheta);
    if (d < bestMouthDist) {
      bestMouthDist = d;
      bestMouthIdx = i;
    }
  }

  let bestBottomIdx = -1;
  let bestBottomDist = Infinity;
  for (let i = 0; i < count; i++) {
    if (i === bestMouthIdx) continue;
    const seatTheta = computeSeatAngle(i, count);
    const d = angularDistance(bottomTheta, seatTheta);
    if (d < bestBottomDist) {
      bestBottomDist = d;
      bestBottomIdx = i;
    }
  }

  return {
    questionerId: ordered[bestBottomIdx].id,
    answererId: ordered[bestMouthIdx].id,
    mouthTheta,
    bottomTheta,
  };
}

/**
 * Easing curve representing realistic bottle spin physics:
 * rapid initial torque release followed by smooth cubic/quartic viscous friction deceleration.
 */
export function easeOutSpin(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - clamped, 4);
}

export function interpolateSpinAngle(
  startAngle: number,
  targetAngle: number,
  startedAt: number,
  durationMs: number,
  nowMs: number,
): { angle: number; progress: number; finished: boolean } {
  if (durationMs <= 0) {
    return { angle: targetAngle, progress: 1, finished: true };
  }
  const rawProgress = Math.max(0, Math.min(1, (nowMs - startedAt) / durationMs));
  const eased = easeOutSpin(rawProgress);
  return {
    angle: startAngle + (targetAngle - startAngle) * eased,
    progress: rawProgress,
    finished: rawProgress >= 1,
  };
}

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(length = 6): string {
  let code = '';
  for (let i = 0; i < length; i++) {
    const idx = Math.floor(Math.random() * ROOM_CODE_ALPHABET.length);
    code += ROOM_CODE_ALPHABET[idx];
  }
  return code;
}

export function sanitizePlayerName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, 22);
}

export function validatePlayerName(raw: string): boolean {
  const cleaned = sanitizePlayerName(raw);
  return cleaned.length >= 2 && cleaned.length <= 22;
}

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

export function validateRoomCode(raw: string): boolean {
  const normalized = normalizeRoomCode(raw);
  return normalized.length >= 4 && normalized.length <= 8;
}

export function canPlayerSpeak(
  playerId: string,
  room: Pick<RoomState, 'ownerId' | 'spin' | 'settings'>,
): boolean {
  if (!room.settings.ownerControlsVoice) return true;
  const mode = room.settings.voiceMode;
  if (mode === 'open' || mode === 'discussion') return true;
  if (playerId === room.ownerId && !room.spin.questionerId && !room.spin.answererId) {
    return true;
  }
  if (mode === 'question') {
    return playerId === room.spin.questionerId;
  }
  if (mode === 'answer') {
    return playerId === room.spin.answererId;
  }
  return true;
}
