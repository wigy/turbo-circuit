import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Roster } from '../src/core/roster.js';

test('counts 0 and 4 throw', () => {
  assert.throws(() => new Roster(0));
  assert.throws(() => new Roster(4));
});

test('new roster has all players active', () => {
  assert.deepEqual(new Roster(3).activeIds(), [0, 1, 2]);
});

test('eliminate flips the flag; re-eliminating is harmless', () => {
  const r = new Roster(2);
  r.eliminate(0);
  r.eliminate(0);
  assert.deepEqual(r.activeIds(), [1]);
  assert.equal(r.hasActive(), true);
  r.eliminate(1);
  assert.equal(r.hasActive(), false);
});

test('applyResults eliminates listed ids and ignores already eliminated', () => {
  const r = new Roster(3);
  r.eliminate(1);
  r.applyResults({ 0: 'advance', 2: 'eliminate', 1: 'advance' });
  assert.deepEqual(r.activeIds(), [0]);
});

test('applyResults with a missing active id throws', () => {
  const r = new Roster(2);
  assert.throws(() => r.applyResults({ 0: 'advance' }));
  assert.deepEqual(r.activeIds(), [0, 1]);
});
