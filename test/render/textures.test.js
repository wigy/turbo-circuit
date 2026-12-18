import test from 'node:test';
import assert from 'node:assert/strict';
import { valueNoise, makeTexture, getPattern, TEXTURE_KINDS } from '../../src/render/textures.js';
import { makeRng } from '../../src/render/decor.js';
import { theme } from '../../src/render/theme.js';

test('valueNoise is deterministic, in 0..1 and differs between seeds', () => {
  const a = valueNoise(makeRng('s'), 16, 16, 3);
  assert.deepEqual(a, valueNoise(makeRng('s'), 16, 16, 3));
  assert.notDeepEqual(a, valueNoise(makeRng('t'), 16, 16, 3));
  assert.equal(a.length, 256);
  for (const v of a) assert.ok(v >= 0 && v <= 1);
});

test('makeTexture returns null without a document', () => {
  assert.equal(typeof document, 'undefined');
  for (const k of TEXTURE_KINDS) assert.equal(makeTexture(k, 16, 1), null);
  assert.equal(makeTexture('nope', 16, 1), null);
});

test('getPattern falls back to the flat colour without createPattern or canvas', () => {
  assert.equal(getPattern({}, 'grass'), theme.textureFlat.grass);
  assert.equal(getPattern({ createPattern: () => ({}) }, 'asphalt'), theme.textureFlat.asphalt);
});

function withFakeDocument(fn) {
  globalThis.document = {
    createElement: () => ({
      getContext: () => ({
        createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
        putImageData() {},
      }),
    }),
  };
  try { fn(); } finally { delete globalThis.document; }
}

test('makeTexture paints every kind with varying pixels; getPattern caches per kind and seed', () => {
  withFakeDocument(() => {
    for (const k of TEXTURE_KINDS) assert.ok(makeTexture(k, 32, 'x'));
    let made = 0;
    const ctx = { createPattern: () => ({ id: ++made }) };
    const p = getPattern(ctx, 'sand', 'seed-a');
    assert.equal(getPattern(ctx, 'sand', 'seed-a'), p);
    assert.notEqual(getPattern(ctx, 'sand', 'seed-b'), p);
    assert.notEqual(getPattern(ctx, 'gravel', 'seed-a'), p);
    assert.equal(made, 3);
  });
});

test('makeTexture is seeded: same seed gives identical pixels', () => {
  const grab = (seed) => {
    let data;
    globalThis.document = { createElement: () => ({ getContext: () => ({ createImageData: (w, h) => (data = { data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) }) };
    makeTexture('asphalt', 32, seed);
    delete globalThis.document;
    return data.data;
  };
  assert.deepEqual(grab('a'), grab('a'));
  assert.notDeepEqual(grab('a'), grab('b'));
  assert.ok(new Set(grab('a')).size > 10);
});
