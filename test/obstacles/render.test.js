import test from 'node:test';
import assert from 'node:assert/strict';
import { drawObstacles, createObstacle } from '../../src/obstacles/index.js';

function mockCtx() {
  const calls = [];
  return new Proxy({ calls }, {
    get: (t, k) => (k === 'calls' ? calls : (...args) => { calls.push(k); }),
    set: () => true,
  });
}

test('empty list draws nothing', () => {
  const ctx = mockCtx();
  drawObstacles(ctx, [], 0);
  assert.equal(ctx.calls.length, 0);
});

test('oil and tornado both draw; each obstacle is drawn once', () => {
  const one = mockCtx();
  drawObstacles(one, [createObstacle(1, 'oil', 5, 5)], 1.5);
  const both = mockCtx();
  drawObstacles(both, [createObstacle(1, 'oil', 5, 5), createObstacle(2, 'tornado', 50, 50)], 1.5);
  assert.ok(one.calls.length > 0);
  assert.ok(both.calls.length > one.calls.length);
  assert.ok(both.calls.includes('ellipse') || both.calls.includes('lineTo'));
  assert.ok(both.calls.includes('arc'));
});

test('unknown obstacle types are ignored', () => {
  const ctx = mockCtx();
  drawObstacles(ctx, [{ type: 'banana', x: 1, y: 1, radius: 5 }], 0);
  assert.equal(ctx.calls.length, 0);
});
