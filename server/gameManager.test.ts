import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILTIN_QUESTIONS, ALL_CATEGORIES } from './questions';
import { GameManager } from './gameManager';
import { resolvePlayersFromBottleAngle } from '../shared/bottleMath';

test('questions database contains at least 300 unique Egyptian Arabic questions across all 9 categories', () => {
  assert.ok(BUILTIN_QUESTIONS.length >= 300, `Expected >= 300 questions, got ${BUILTIN_QUESTIONS.length}`);
  const categories = new Set(BUILTIN_QUESTIONS.map((q) => q.category));
  assert.equal(categories.size, ALL_CATEGORIES.length);
  for (const cat of ALL_CATEGORIES) {
    const count = BUILTIN_QUESTIONS.filter((q) => q.category === cat).length;
    assert.ok(count >= 30, `Category ${cat} has only ${count} questions`);
  }
  const uniqueTexts = new Set(BUILTIN_QUESTIONS.map((q) => q.textAr));
  assert.equal(uniqueTexts.size, BUILTIN_QUESTIONS.length);
});

test('room creation, joining, full-room limit, and non-existent room errors work', () => {
  const gm = new GameManager();
  const created = gm.createRoom('sock-1', { name: 'أحمد', avatar: 'crown' });
  assert.equal(created.ok, true);
  assert.ok(created.room);
  const code = created.room!.code;
  assert.equal(created.room!.players[0].isOwner, true);

  const missing = gm.joinRoom('sock-2', { code: 'ZZZZZZ', name: 'سارة', avatar: 'moon' });
  assert.equal(missing.ok, false);
  assert.equal(missing.errorCode, 'ROOM_NOT_FOUND');

  for (let i = 2; i <= 12; i++) {
    const joined = gm.joinRoom(`sock-${i}`, { code, name: `لاعب ${i}`, avatar: 'bolt' });
    assert.equal(joined.ok, true);
  }

  const overflow = gm.joinRoom('sock-13', { code, name: 'زيادة', avatar: 'flame' });
  assert.equal(overflow.ok, false);
  assert.equal(overflow.errorCode, 'ROOM_FULL');
});

test('spinBottle determines questioner and answerer strictly from targetAngle and selects a valid question', () => {
  const gm = new GameManager();
  const c = gm.createRoom('s1', { name: 'كريم', avatar: 'falcon' });
  const code = c.room!.code;
  gm.joinRoom('s2', { code, name: 'ندى', avatar: 'lotus' });
  gm.joinRoom('s3', { code, name: 'يوسف', avatar: 'comet' });

  const startRes = gm.startGame('s1');
  assert.equal(startRes.ok, true);

  const spinRes = gm.spinBottle('s1');
  assert.equal(spinRes.ok, true);
  assert.ok(spinRes.room);
  const spin = spinRes.room!.spin;
  assert.equal(spin.isSpinning, true);

  const expected = resolvePlayersFromBottleAngle(spin.targetAngle, spinRes.room!.players);
  assert.equal(spin.questionerId, expected.questionerId);
  assert.equal(spin.answererId, expected.answererId);
  assert.notEqual(spin.questionerId, spin.answererId);

  gm.finalizeSpin(code, spin.spinId);
  const updated = gm.getRoomState(code)!;
  assert.equal(updated.spin.isSpinning, false);
  assert.ok(updated.currentQuestion);
});

test('custom questions can be added and removed by owner', () => {
  const gm = new GameManager();
  const c = gm.createRoom('s1', { name: 'مريم', avatar: 'diamond' });
  const code = c.room!.code;
  gm.joinRoom('s2', { code, name: 'طارق', avatar: 'sphinx' });

  const addRes = gm.addCustomQuestion('s1', {
    textAr: 'إيه أكتر أغنية بتحب تغنيها في العربية؟',
    category: 'funny',
    type: 'truth',
  });
  assert.equal(addRes.ok, true);
  let room = gm.getRoomState(code)!;
  assert.equal(room.customQuestions.length, 1);

  const customId = room.customQuestions[0].id;
  const nonOwnerRemove = gm.removeCustomQuestion('s2', customId);
  assert.equal(nonOwnerRemove.ok, false);

  const ownerRemove = gm.removeCustomQuestion('s1', customId);
  assert.equal(ownerRemove.ok, true);
  room = gm.getRoomState(code)!;
  assert.equal(room.customQuestions.length, 0);
});
