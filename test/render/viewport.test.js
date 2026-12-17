import test from 'node:test';
import assert from 'node:assert/strict';
import { computeViewport } from '../../src/render/viewport.js';

test('wide window letterboxes horizontally', () => {
  const v = computeViewport(1920, 720, 960, 720);
  assert.equal(v.scale, 1);
  assert.equal(v.offsetX, 480);
  assert.equal(v.offsetY, 0);
});
test('tall window letterboxes vertically', () => {
  const v = computeViewport(960, 1000, 960, 720);
  assert.equal(v.scale, 1);
  assert.equal(v.offsetX, 0);
  assert.equal(v.offsetY, 140);
});
test('exact fit', () => {
  assert.deepEqual(computeViewport(960, 720, 960, 720), { scale: 1, offsetX: 0, offsetY: 0 });
});
test('zero-size window gives no NaN', () => {
  const v = computeViewport(0, 0, 960, 720);
  assert.ok(Object.values(v).every(Number.isFinite));
});
