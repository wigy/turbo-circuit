import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGate, DEFAULT_TIMING } from '../src/gate.js';

const T = DEFAULT_TIMING;
const seq = (...v) => { let i = 0; return () => v[Math.min(i++, v.length - 1)]; };

test('initial state is closed; open with startOpen', () => {
  const g = createGate({ rng: () => 0 });
  assert.equal(g.isClosed(), true);
  assert.equal(g.isOpen(), false);
  const o = createGate({ rng: () => 0, startOpen: true });
  assert.equal(o.isOpen(), true);
  assert.equal(o.isClosed(), false);
});

test('rng 0 toggles exactly at min durations', () => {
  const g = createGate({ rng: () => 0 });
  assert.equal(g.remainingMs(), T.closedMin);
  g.update(T.closedMin - 1);
  assert.equal(g.isClosed(), true);
  g.update(1);
  assert.equal(g.isOpen(), true);
  assert.equal(g.remainingMs(), T.openMin);
  g.update(T.openMin - 1);
  assert.equal(g.isOpen(), true);
  g.update(1);
  assert.equal(g.isClosed(), true);
});

test('rng 1 toggles at max durations', () => {
  const g = createGate({ rng: () => 1 });
  g.update(T.closedMax - 1);
  assert.equal(g.isClosed(), true);
  g.update(1);
  assert.equal(g.isOpen(), true);
  g.update(T.openMax - 1);
  assert.equal(g.isOpen(), true);
  g.update(1);
  assert.equal(g.isClosed(), true);
});

test('intermediate rng interpolates', () => {
  const g = createGate({ rng: seq(0.5, 0.25) });
  assert.equal(g.remainingMs(), 7000);
  g.update(7000);
  assert.equal(g.isOpen(), true);
  assert.equal(g.remainingMs(), 2500);
});

test('large dt crosses several transitions', () => {
  const g = createGate({ rng: () => 0 }); // 4000 closed, 2000 open
  g.update(4000 + 2000 + 4000 + 500);
  assert.equal(g.isOpen(), true);
  assert.equal(g.remainingMs(), 1500);
});

test('update(0) and negative dt change nothing', () => {
  const g = createGate({ rng: () => 0 });
  g.update(1000);
  g.update(0);
  g.update(-500);
  assert.equal(g.remainingMs(), 3000);
  assert.equal(g.isClosed(), true);
});

test('reset restores initial state and fresh duration', () => {
  const g = createGate({ rng: seq(0, 1, 0.5) });
  g.update(T.closedMin);
  assert.equal(g.isOpen(), true);
  g.reset();
  assert.equal(g.isClosed(), true);
  assert.equal(g.remainingMs(), 7000);
});

test('invalid timing throws RangeError', () => {
  assert.throws(() => createGate({ timing: { ...T, closedMin: 0 } }), RangeError);
  assert.throws(() => createGate({ timing: { ...T, openMin: 5000, openMax: 4000 } }), RangeError);
  assert.throws(() => createGate({ timing: { ...T, closedMin: 11000 } }), RangeError);
});

test('real Math.random phases stay within range', () => {
  const g = createGate();
  for (let i = 0; i < 2000; i++) {
    const wasOpen = g.isOpen();
    const [min, max] = wasOpen ? [T.openMin, T.openMax] : [T.closedMin, T.closedMax];
    const d = g.remainingMs();
    assert.ok(d >= min && d <= max, `duration ${d} out of [${min}, ${max}]`);
    g.update(d);
    assert.notEqual(g.isOpen(), wasOpen);
  }
});
