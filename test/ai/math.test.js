import test from 'node:test';
import assert from 'node:assert/strict';
import { wrapAngle, clamp, dist } from '../../src/ai/math.js';

test('wrapAngle keeps small angles', () => {
  assert.equal(wrapAngle(0.5), 0.5);
  assert.equal(wrapAngle(-0.5), -0.5);
});

test('wrapAngle wraps around ±π', () => {
  assert.ok(Math.abs(wrapAngle(Math.PI + 0.1) - (-Math.PI + 0.1)) < 1e-9);
  assert.ok(Math.abs(wrapAngle(-Math.PI - 0.1) - (Math.PI - 0.1)) < 1e-9);
  assert.ok(Math.abs(Math.abs(wrapAngle(5 * Math.PI)) - Math.PI) < 1e-9);
  assert.ok(Math.abs(wrapAngle(2 * Math.PI)) < 1e-9);
});

test('clamp clamps at both bounds', () => {
  assert.equal(clamp(5, 0, 1), 1);
  assert.equal(clamp(-5, 0, 1), 0);
  assert.equal(clamp(0.3, 0, 1), 0.3);
});

test('dist is the euclidean distance', () => {
  assert.equal(dist({ x: 0, y: 0 }, { x: 3, y: 4 }), 5);
  assert.equal(dist({ x: 1, y: 1 }, { x: 1, y: 1 }), 0);
});
