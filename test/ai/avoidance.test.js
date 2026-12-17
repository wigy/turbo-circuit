import test from 'node:test';
import assert from 'node:assert/strict';
import { avoidanceOffset, BLOCKED_THROTTLE } from '../../src/ai/avoidance.js';

const car = { x: 0, y: 0, heading: 0 };
const target = { x: 300, y: 0 };

test('obstacle slightly left of path pushes the target right (+y), and vice versa', () => {
  const l = avoidanceOffset(car, target, [{ x: 100, y: -5, radius: 10 }]);
  assert.ok(target.y + l.y > 0);
  const r = avoidanceOffset(car, target, [{ x: 100, y: 5, radius: 10 }]);
  assert.ok(target.y + r.y < 0);
});

test('offset is large enough to clear radius + carRadius', () => {
  const o = { x: 100, y: 0, radius: 10 };
  const a = avoidanceOffset(car, target, [o], { carRadius: 12 });
  // the new aim point is level with the obstacle and at least radius + carRadius off its centre
  const aim = { x: target.x + a.x, y: target.y + a.y };
  assert.ok(Math.abs(aim.y - o.y) >= 22);
  assert.ok(Math.abs(aim.x - o.x) < 1);
});

test('no offset for far, behind or off-path obstacles', () => {
  const opt = { carRadius: 12, lookAheadDistance: 150 };
  for (const o of [
    { x: 400, y: 0, radius: 10 },
    { x: -100, y: 0, radius: 10 },
    { x: 100, y: 80, radius: 10 },
  ]) {
    const a = avoidanceOffset(car, target, [o], opt);
    assert.equal(a.x, 0);
    assert.equal(a.y, 0);
    assert.equal(a.throttleLimit, 1);
  }
});

test('blocked on both sides: no offset, throttle lifted', () => {
  const a = avoidanceOffset(car, target, [
    { x: 100, y: -20, radius: 10 },
    { x: 100, y: 20, radius: 10 },
  ]);
  assert.equal(a.blocked, true);
  assert.equal(a.throttleLimit, BLOCKED_THROTTLE);
  assert.equal(a.y, 0);
});

test('slalom: left and right obstacles far apart in distance are dodged one at a time', () => {
  const a = avoidanceOffset(car, target, [
    { x: 40, y: -20, radius: 10 },
    { x: 130, y: 20, radius: 10 },
  ]);
  assert.equal(a.blocked, false);
  assert.equal(a.throttleLimit, 1);
  assert.notEqual(a.y, 0);
});

test('no obstacles: nothing', () => {
  assert.equal(avoidanceOffset(car, target, []).y, 0);
});
