import test from 'node:test';
import assert from 'node:assert/strict';
import { KEY_SETS } from '../src/input/keysets.js';

test('there are exactly 3 sets', () => {
  assert.equal(KEY_SETS.length, 3);
});

test('every set has left, right and accelerate', () => {
  for (const s of KEY_SETS) {
    for (const k of ['left', 'right', 'accelerate']) {
      assert.equal(typeof s[k], 'string');
      assert.ok(s[k].length > 0);
    }
  }
});

test('no code is duplicated across sets', () => {
  const codes = KEY_SETS.flatMap((s) => [s.left, s.right, s.accelerate]);
  assert.equal(new Set(codes).size, codes.length);
});
