import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSeatAngle,
  resolvePlayersFromBottleAngle,
  interpolateSpinAngle,
  validatePlayerName,
  validateRoomCode,
  canPlayerSpeak,
  normalizeRoomCode,
} from './bottleMath';
import type { Player, RoomState } from './types';

function makePlayers(count: number): Pick<Player, 'id' | 'seatIndex'>[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`,
    seatIndex: i,
  }));
}

test('resolvePlayersFromBottleAngle maps mouth (+X rotated by -theta) and bottom accurately for 2 players', () => {
  const players = makePlayers(2);
  // Seat 0 is at -PI/2 (top), Seat 1 is at +PI/2 (bottom)
  // To point mouth at Seat 0 (-PI/2), rotation.y = -(-PI/2) = +PI/2
  const resTop = resolvePlayersFromBottleAngle(Math.PI / 2, players);
  assert.equal(resTop.answererId, 'p1');
  assert.equal(resTop.questionerId, 'p2');

  // To point mouth at Seat 1 (+PI/2), rotation.y = -PI/2
  const resBottom = resolvePlayersFromBottleAngle(-Math.PI / 2, players);
  assert.equal(resBottom.answererId, 'p2');
  assert.equal(resBottom.questionerId, 'p1');
});

test('resolvePlayersFromBottleAngle always returns distinct questioner and answerer for 3..12 players across arbitrary angles', () => {
  for (let count = 2; count <= 12; count++) {
    const players = makePlayers(count);
    for (let deg = 0; deg < 360; deg += 15) {
      const rotY = (deg * Math.PI) / 180;
      const res = resolvePlayersFromBottleAngle(rotY, players);
      assert.ok(res.answererId, `answerer missing for count=${count}, deg=${deg}`);
      assert.ok(res.questionerId, `questioner missing for count=${count}, deg=${deg}`);
      assert.notEqual(
        res.answererId,
        res.questionerId,
        `expected distinct players for count=${count}, deg=${deg}`,
      );
    }
  }
});

test('computeSeatAngle aligns mouth pointing directly to each seat', () => {
  const players = makePlayers(6);
  for (let i = 0; i < 6; i++) {
    const seatTheta = computeSeatAngle(i, 6);
    const rotY = -seatTheta;
    const res = resolvePlayersFromBottleAngle(rotY, players);
    assert.equal(res.answererId, `p${i + 1}`);
  }
});

test('interpolateSpinAngle starts at startAngle and converges monotonically to targetAngle', () => {
  const start = 0.5;
  const target = 0.5 + Math.PI * 10;
  const t0 = interpolateSpinAngle(start, target, 1000, 4000, 1000);
  assert.equal(t0.angle, start);
  assert.equal(t0.finished, false);

  const tMid = interpolateSpinAngle(start, target, 1000, 4000, 3000);
  assert.ok(tMid.angle > start && tMid.angle < target);
  assert.equal(tMid.finished, false);

  const tEnd = interpolateSpinAngle(start, target, 1000, 4000, 5000);
  assert.equal(tEnd.angle, target);
  assert.equal(tEnd.finished, true);
});

test('validation helpers accept Egyptian Arabic names and clean room codes', () => {
  assert.equal(validatePlayerName('أحمد'), true);
  assert.equal(validatePlayerName('سارة محمد'), true);
  assert.equal(validatePlayerName(' '), false);
  assert.equal(validatePlayerName('ا'), false);

  assert.equal(normalizeRoomCode(' ab-34z '), 'AB34Z');
  assert.equal(validateRoomCode('H0M92A'), true);
  assert.equal(validateRoomCode('12'), false);
});

test('canPlayerSpeak enforces voice modes accurately', () => {
  const baseRoom: Pick<RoomState, 'ownerId' | 'spin' | 'settings'> = {
    ownerId: 'p1',
    spin: {
      spinId: 's1',
      initiatedBy: 'p1',
      startAngle: 0,
      targetAngle: 1,
      startedAt: 0,
      durationMs: 4000,
      isSpinning: false,
      questionerId: 'p2',
      answererId: 'p3',
    },
    settings: {
      gameMode: 'truth',
      selectedCategories: ['friends'],
      voiceMode: 'question',
      ownerControlsVoice: true,
      allowAnyPlayerToSpin: true,
      maxPlayers: 12,
      turnTimerSec: 0,
    },
  };

  assert.equal(canPlayerSpeak('p2', baseRoom), true);
  assert.equal(canPlayerSpeak('p3', baseRoom), false);
  assert.equal(canPlayerSpeak('p4', baseRoom), false);

  baseRoom.settings.voiceMode = 'answer';
  assert.equal(canPlayerSpeak('p2', baseRoom), false);
  assert.equal(canPlayerSpeak('p3', baseRoom), true);

  baseRoom.settings.voiceMode = 'discussion';
  assert.equal(canPlayerSpeak('p4', baseRoom), true);
});
