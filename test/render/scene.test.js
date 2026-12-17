import test from 'node:test';
import assert from 'node:assert/strict';
import { drawGate, drawWalls, drawBridges } from '../../src/render/scene.js';

function fakeCtx() {
  const calls = [];
  return new Proxy({ calls }, {
    get: (t, k) => (k === 'calls' ? calls : (...a) => { calls.push(k); }),
    set: () => true,
  });
}
const gate = { x1: 0, y1: 0, x2: 0, y2: 100 };

test('gate draws differently open and closed', () => {
  const a = fakeCtx(); const b = fakeCtx();
  drawGate(a, gate, true);
  drawGate(b, gate, false);
  assert.notDeepEqual(a.calls, b.calls);
  assert.ok(a.calls.includes('arc'));
  assert.ok(b.calls.includes('lineTo'));
});
test('walls: one stroke per wall', () => {
  const c = fakeCtx();
  const w = { points: [{ x: 0, y: 0 }, { x: 5, y: 5 }] };
  drawWalls(c, [w, w, w]);
  assert.equal(c.calls.filter((x) => x === 'stroke').length, 3);
});
test('bridges: one deck per bridge', () => {
  const c = fakeCtx();
  drawBridges(c, [{ x: 1, y: 1, width: 10, height: 5 }, { x: 5, y: 5, width: 10, height: 5 }]);
  assert.equal(c.calls.filter((x) => x === 'fillRect').length, 2);
});
