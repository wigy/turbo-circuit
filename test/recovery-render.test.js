import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RECOVERY } from '../src/recovery.js';
import { helicopterPose, drawRecovery, SCREEN } from '../src/recovery-render.js';

const mk = (phase, t) => ({ x: 100, y: 100, angle: 0, recovery: { phase, t, target: { x: 300, y: 200, angle: 0 } } });
const offScreen = (p) => p.x < 0 || p.y < 0 || p.x > SCREEN.W || p.y > SCREEN.H;

test('fly-in starts off screen and ends at the target', () => {
  const s = helicopterPose(mk('flyIn', 0), 0);
  assert.ok(offScreen(s));
  const e = helicopterPose(mk('flyIn', RECOVERY.FLY_IN), RECOVERY.FLY_IN);
  assert.equal(e.x, 300);
  assert.equal(e.y, 200);
});

test('wait phase shows dimmed wreck with helicopter off screen', () => {
  const p = helicopterPose(mk('wait', 0.1), 0.1);
  assert.ok(p.carVisible);
  assert.ok(p.carAlpha < 1);
  assert.ok(offScreen(p));
});

test('drop phase ends with final alpha and scale', () => {
  const p = helicopterPose(mk('drop', RECOVERY.DROP), RECOVERY.DROP);
  assert.equal(p.carAlpha, 1);
  assert.ok(Math.abs(p.scale - 1) < 1e-9);
  const q = helicopterPose(mk('drop', 0), 0);
  assert.equal(q.carAlpha, 0);
  assert.ok(Math.abs(q.scale - 1.2) < 1e-9);
});

test('rotorAngle increases with time and pose is deterministic', () => {
  const a = helicopterPose(mk('flyIn', 0.2), 0.2);
  const b = helicopterPose(mk('flyIn', 0.4), 0.4);
  assert.ok(b.rotorAngle > a.rotorAngle);
  assert.deepEqual(helicopterPose(mk('flyIn', 0.2), 0.2), a);
});

test('drawRecovery makes no draw calls when not recovering', () => {
  const calls = [];
  const ctx = new Proxy({}, { get: (_, k) => (...args) => calls.push(k) });
  drawRecovery(ctx, { x: 0, y: 0, recovery: null }, 0);
  assert.equal(calls.length, 0);
});

test('drawRecovery draws for each recovering car', () => {
  const calls = [];
  const ctx = new Proxy({}, { get: (_, k) => (...args) => calls.push(k), set: () => true });
  drawRecovery(ctx, mk('flyIn', 0.5), 0);
  assert.ok(calls.includes('stroke'));
});
