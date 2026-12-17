import test from 'node:test';
import assert from 'node:assert/strict';
import { obstacleCounts, DIFFICULTY } from '../../src/obstacles/index.js';

test('values at key races', () => {
  assert.deepEqual(obstacleCounts(1), { oil: 0, tornado: 0 });
  assert.deepEqual(obstacleCounts(2), { oil: 1, tornado: 0 });
  assert.deepEqual(obstacleCounts(4), { oil: 2, tornado: 1 });
  assert.deepEqual(obstacleCounts(7), { oil: 3, tornado: 2 });
  assert.deepEqual(obstacleCounts(85), { oil: DIFFICULTY.MAX_OIL, tornado: DIFFICULTY.MAX_TORNADO });
});

test('monotonic and capped over 1..100', () => {
  let prev = obstacleCounts(1);
  for (let r = 2; r <= 100; r++) {
    const c = obstacleCounts(r);
    assert.ok(c.oil >= prev.oil && c.tornado >= prev.tornado);
    assert.ok(c.oil <= DIFFICULTY.MAX_OIL && c.tornado <= DIFFICULTY.MAX_TORNADO);
    prev = c;
  }
});

test('invalid input throws', () => {
  for (const bad of [0, -1, 1.5, NaN, '3', undefined]) {
    assert.throws(() => obstacleCounts(bad), RangeError);
  }
});
