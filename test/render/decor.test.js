import test from 'node:test';
import assert from 'node:assert/strict';
import { theme } from '../../src/render/theme.js';
import { makeRng, grassLayout, drawBackground, layoutFor } from '../../src/render/decor.js';

const seq = (seed) => { const r = makeRng(seed); return Array.from({ length: 5 }, r); };

test('makeRng is deterministic per seed and differs between seeds', () => {
  assert.deepEqual(seq('oval'), seq('oval'));
  assert.notDeepEqual(seq('oval'), seq('eight'));
  for (const v of seq('x')) assert.ok(v >= 0 && v < 1);
});
test('grassLayout is stable and inside the world', () => {
  const a = grassLayout(makeRng('c'), 960, 720);
  assert.deepEqual(a, grassLayout(makeRng('c'), 960, 720));
  assert.ok(a.stripes.some((s) => s.alt) && a.stripes.some((s) => !s.alt));
  for (const s of a.stripes) assert.ok(s.x >= 0 && s.x + s.w <= 960);
  for (const t of a.tufts) assert.ok(t.x >= 0 && t.x <= 960 && t.y >= 0 && t.y <= 720);
});
test('layoutFor is memoised; drawBackground falls back to a plain fill without a document', () => {
  assert.equal(layoutFor('a', 960, 720), layoutFor('a', 960, 720));
  const calls = [];
  const ctx = new Proxy({}, { get: (t, k) => (k === 'getTransform' ? undefined : (...a) => calls.push(k)), set: () => true });
  drawBackground(ctx, 960, 720, layoutFor('a', 960, 720));
  assert.deepEqual(calls, ['fillRect']);
});
test('paintLayout path uses textured grass and stripe overlays when a canvas exists', () => {
  const fills = [];
  const layer = { getContext: () => new Proxy({}, { get: (t, k) => (k === 'createPattern' ? undefined : () => {}), set: (t, k, v) => { if (k === 'fillStyle') fills.push(v); return true; } }) };
  globalThis.document = { createElement: () => layer };
  try {
    const ctx = new Proxy({}, { get: (t, k) => (k === 'getTransform' ? undefined : () => {}), set: () => true });
    drawBackground(ctx, 960, 720, layoutFor('textured', 960, 720));
  } finally { delete globalThis.document; }
  assert.equal(fills[0], theme.textureFlat.grass); // no createPattern: flat fallback
  assert.ok(fills.includes(theme.grassStripeDark) && fills.includes(theme.grassStripeLight));
});
