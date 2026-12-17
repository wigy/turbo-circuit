import test from 'node:test';
import assert from 'node:assert/strict';
import { skillForRace } from '../../src/ai/difficulty.js';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test('race 1 is the easiest, race 40 the hardest', () => {
  const s = skillForRace(1);
  close(s.maxSpeedFactor, 0.7);
  close(s.avoidChance, 0.5);
  close(s.gateChance, 0.3);
  close(s.steerNoise, 0.15);
  const h = skillForRace(40);
  close(h.maxSpeedFactor, 1);
  close(h.avoidChance, 0.95);
  close(h.gateChance, 0.9);
  close(h.steerNoise, 0.02);
});

test('values change monotonically up to race 40, then stay flat', () => {
  for (let r = 1; r < 85; r++) {
    const a = skillForRace(r);
    const b = skillForRace(r + 1);
    assert.ok(b.maxSpeedFactor >= a.maxSpeedFactor);
    assert.ok(b.avoidChance >= a.avoidChance);
    assert.ok(b.gateChance >= a.gateChance);
    assert.ok(b.steerNoise <= a.steerNoise);
    if (r < 40) assert.ok(b.maxSpeedFactor > a.maxSpeedFactor);
  }
});

test('out-of-range races are clamped', () => {
  assert.deepEqual(skillForRace(0), skillForRace(1));
  assert.deepEqual(skillForRace(-5), skillForRace(1));
  assert.deepEqual(skillForRace(200), skillForRace(85));
});

test('race 85 uses the maximum skill', () => {
  assert.deepEqual(skillForRace(85), skillForRace(40));
  close(skillForRace(85).maxSpeedFactor, 1);
});
