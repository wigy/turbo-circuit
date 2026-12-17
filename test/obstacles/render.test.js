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

test('one save/restore group per obstacle', () => {
  const ctx = mockCtx();
  drawObstacles(ctx, [createObstacle(1, 'oil', 5, 5), createObstacle(2, 'tornado', 50, 50)], 1.5);
  assert.equal(ctx.calls.filter((c) => c === 'save').length, 2);
  assert.equal(ctx.calls.filter((c) => c === 'restore').length, 2);
  assert.ok(ctx.calls.includes('ellipse'));
  assert.ok(ctx.calls.includes('arc'));
});
