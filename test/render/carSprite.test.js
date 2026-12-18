import test from 'node:test';
import assert from 'node:assert/strict';
import { paintCar, getCarSprite } from '../../src/render/carSprite.js';

function fakeCtx() {
  const fills = [];
  const grad = { addColorStop() {} };
  const ctx = new Proxy({}, {
    get: (t, k) => (k === 'createLinearGradient' || k === 'createRadialGradient' ? () => grad : () => {}),
    set: (t, k, v) => { if (k === 'fillStyle') fills.push(v); return true; },
  });
  return { ctx, fills };
}

test('getCarSprite returns null without document', () => {
  assert.equal(globalThis.document, undefined);
  assert.equal(getCarSprite('#123456', 1), null);
});

test('getCarSprite caches by colour and scale', () => {
  let created = 0;
  globalThis.document = {
    createElement: () => { created++; return { width: 0, height: 0, getContext: () => fakeCtx().ctx }; },
  };
  try {
    const a = getCarSprite('#abcdef', 2);
    assert.ok(a);
    assert.equal(getCarSprite('#abcdef', 2), a);
    assert.equal(created, 1);
    getCarSprite('#abcdef', 1);
    getCarSprite('#fedcba', 2);
    assert.equal(created, 3);
  } finally {
    delete globalThis.document;
  }
});

test('paintCar runs on a fake ctx and uses the given colour', () => {
  const { ctx, fills } = fakeCtx();
  paintCar(ctx, '#ff00aa');
  assert.ok(fills.includes('#ff00aa'));
});
