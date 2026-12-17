import test from 'node:test';
import assert from 'node:assert/strict';
import { frameForRace } from '../../src/render/frame.js';

test('frameForRace builds a closed-gate frame', () => {
  const c = { id: 'x' };
  assert.deepEqual(frameForRace(1, () => c), { circuit: c, gate: { open: false } });
});

test('frameForRace returns null when the lookup throws or returns nothing', () => {
  assert.equal(frameForRace(5, () => { throw new Error('no circuit'); }), null);
  assert.equal(frameForRace(85, () => null), null);
});

test('frameForRace does not throw for any race with the real circuits', () => {
  for (const n of [1, 4, 5, 8, 85, 86]) assert.doesNotThrow(() => frameForRace(n));
});
