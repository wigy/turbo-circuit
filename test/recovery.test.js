import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RECOVERY, findSafePoint, startRecovery, updateRecovery, isRecovering } from '../src/recovery.js';

// Square loop, 400 px per side, driving direction +x on the bottom edge.
const centerline = [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 400 }, { x: 0, y: 400 }];
const mkTrack = (extra = {}) => ({ centerline, width: 60, obstacles: [], bridges: [], gate: null, ...extra });
const mkCar = (extra = {}) => ({
  id: 1, x: 200, y: 0, angle: 0, speed: 300, vx: 300, vy: 0, state: 'driving',
  controlLossTimer: 1, upgrades: { speed: 2, wrenches: 3 }, lap: 2, progress: 200, ...extra,
});

test('findSafePoint returns centerline point with tangent angle, behind progress', () => {
  const p = findSafePoint(mkTrack(), mkCar(), []);
  assert.deepEqual(p, { x: 200, y: 0, angle: 0 });
  const q = findSafePoint(mkTrack(), mkCar({ progress: 500 }), []);
  assert.equal(q.x, 400);
  assert.equal(q.y, 100);
  assert.equal(q.angle, Math.PI / 2);
});

test('never returns a point ahead of progress', () => {
  const p = findSafePoint(mkTrack({ obstacles: [{ x: 200, y: 0, r: 5 }] }), mkCar(), []);
  assert.ok(p.y === 0 && p.x < 200);
});

test('skips bridge, obstacle, gate and other car', () => {
  const car = mkCar();
  const bridge = { polygon: [{ x: 150, y: -20 }, { x: 250, y: -20 }, { x: 250, y: 20 }, { x: 150, y: 20 }] };
  assert.ok(findSafePoint(mkTrack({ bridges: [bridge] }), car, []).x < 150);
  assert.ok(findSafePoint(mkTrack({ obstacles: [{ x: 200, y: 0, r: 30 }] }), car, []).x <= 150);
  assert.ok(findSafePoint(mkTrack({ gate: { x: 200, y: 0, r: 10, open: true } }), car, []).x <= 150);
  const other = { id: 2, x: 190, y: 0, state: 'driving' };
  assert.ok(findSafePoint(mkTrack(), car, [other]).x <= 140);
  const dead = { id: 3, x: 200, y: 0, state: 'destroyed' };
  assert.equal(findSafePoint(mkTrack(), car, [dead]).x, 200);
});

test('falls back when every candidate is blocked', () => {
  const track = mkTrack({ obstacles: [{ x: 200, y: 200, r: 1000 }] });
  const p = findSafePoint(track, mkCar(), []);
  assert.ok(p && Number.isFinite(p.x) && Number.isFinite(p.angle));
});

test('startRecovery sets destroyed state and is idempotent', () => {
  const car = mkCar();
  startRecovery(car, mkTrack(), [], 0);
  assert.equal(car.state, 'destroyed');
  assert.ok(isRecovering(car));
  const rec = car.recovery;
  startRecovery(car, mkTrack(), [], 5);
  assert.equal(car.recovery, rec);
});

test('updateRecovery runs phases and ends drivable after 2.5 s', () => {
  const car = mkCar();
  startRecovery(car, mkTrack(), [], 0);
  updateRecovery(car, 0.4, []);
  assert.equal(car.recovery.phase, 'wait');
  updateRecovery(car, 0.2, []);
  assert.equal(car.recovery.phase, 'flyIn');
  updateRecovery(car, RECOVERY.FLY_IN - 0.1, []);
  assert.equal(car.recovery.phase, 'drop');
  assert.equal(car.recovery.t, 0);
  updateRecovery(car, 0.4, []);
  assert.ok(isRecovering(car));
  updateRecovery(car, 0.1, []);
  assert.equal(car.state, 'driving');
  assert.equal(car.recovery, null);
  assert.equal(car.speed, 0);
  assert.equal(car.vx, 0);
  assert.equal(car.vy, 0);
  assert.equal(car.controlLossTimer, 0);
});

test('a single large dt completes the sequence', () => {
  const car = mkCar();
  startRecovery(car, mkTrack(), [], 0);
  updateRecovery(car, 2.5, []);
  assert.equal(car.state, 'driving');
});

test('re-picks target when another car blocks it at drop time', () => {
  const car = mkCar();
  startRecovery(car, mkTrack(), [], 0);
  const first = car.recovery.target;
  const other = { id: 2, x: first.x, y: first.y, state: 'driving' };
  updateRecovery(car, RECOVERY.WAIT + RECOVERY.FLY_IN, [other]);
  assert.notDeepEqual(car.recovery.target, first);
  updateRecovery(car, RECOVERY.DROP, [other]);
  assert.ok(Math.hypot(car.x - other.x, car.y - other.y) >= 50);
});

test('upgrades, lap and progress unchanged after recovery', () => {
  const car = mkCar();
  startRecovery(car, mkTrack(), [], 0);
  updateRecovery(car, 2.5, []);
  assert.deepEqual(car.upgrades, { speed: 2, wrenches: 3 });
  assert.equal(car.lap, 2);
  assert.equal(car.progress, 200);
});
