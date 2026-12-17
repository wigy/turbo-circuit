import test from 'node:test';
import assert from 'node:assert/strict';
import { createAudio } from '../../src/audio/audio.js';
import { createFakeContext } from './fake-context.js';

const mem = (init = {}) => {
  const d = { ...init };
  return { getItem: (k) => d[k] ?? null, setItem: (k, v) => { d[k] = String(v); }, d };
};
const fx = () => {
  const calls = [];
  return { calls, effects: { crash: (ctx, dest) => { calls.push(ctx.currentTime); ctx.createGain(); } } };
};

test('no context before unlock; unlock creates and resumes', () => {
  let made = 0;
  const ctx = createFakeContext({ state: 'suspended' });
  const a = createAudio({ contextFactory: () => { made++; return ctx; }, storage: mem() });
  assert.equal(made, 0);
  assert.equal(a.ready(), false);
  a.unlock();
  assert.equal(made, 1);
  assert.equal(ctx.resumed, 1);
  assert.equal(a.ready(), true);
});

test('play while muted creates no nodes', () => {
  const ctx = createFakeContext();
  const { effects } = fx();
  const a = createAudio({ contextFactory: () => ctx, storage: mem(), effects });
  a.unlock();
  const before = ctx.nodes.length;
  a.setMuted(true);
  a.play('crash');
  assert.equal(ctx.nodes.length, before);
  a.setMuted(false);
  a.play('crash');
  assert.equal(ctx.nodes.length, before + 1);
});

test('toggleMuted flips and writes storage; loaded on creation', () => {
  const s = mem();
  const a = createAudio({ contextFactory: () => createFakeContext(), storage: s });
  a.toggleMuted();
  assert.equal(a.isMuted(), true);
  assert.equal(s.d['turbo-circuit.muted'], '1');
  const b = createAudio({ contextFactory: () => createFakeContext(), storage: s });
  assert.equal(b.isMuted(), true);
  b.toggleMuted();
  assert.equal(s.d['turbo-circuit.muted'], '0');
});

test('throwing storage is tolerated', () => {
  const bad = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  const a = createAudio({ contextFactory: () => createFakeContext(), storage: bad });
  assert.equal(a.isMuted(), false);
  a.toggleMuted();
  assert.equal(a.isMuted(), true);
});

test('missing or throwing context factory gives no-op audio', () => {
  for (const contextFactory of [() => null, () => { throw new Error('no'); }]) {
    const a = createAudio({ contextFactory, storage: mem(), effects: fx().effects });
    a.unlock();
    assert.equal(a.ready(), false);
    a.play('crash');
  }
});

test('unknown effect and throwing effect do not raise', () => {
  const a = createAudio({
    contextFactory: () => createFakeContext(), storage: mem(),
    effects: { boom() { throw new Error('x'); } },
  });
  a.unlock();
  const warn = console.warn;
  console.warn = () => {};
  try {
    a.play('nope');
    a.play('boom');
  } finally { console.warn = warn; }
});

test('same-name throttle at 40 ms', () => {
  const ctx = createFakeContext();
  const { calls, effects } = fx();
  const a = createAudio({ contextFactory: () => ctx, storage: mem(), effects });
  a.unlock();
  a.play('crash');
  ctx.currentTime = 0.039;
  a.play('crash');
  assert.equal(calls.length, 1);
  ctx.currentTime = 0.04;
  a.play('crash');
  assert.equal(calls.length, 2);
});

test('play resumes a still-suspended context', () => {
  const ctx = createFakeContext({ state: 'suspended' });
  const audio = createAudio({ contextFactory: () => ctx, storage: null, effects: { x() {} } });
  audio.unlock();
  ctx.state = 'suspended';
  const before = ctx.resumed;
  audio.play('x');
  assert.equal(ctx.resumed, before + 1);
});

test('setPaused suspends and resumes the context; play does not resume while paused', () => {
  const ctx = createFakeContext();
  const { effects } = fx();
  const a = createAudio({ contextFactory: () => ctx, storage: mem(), effects });
  a.unlock();
  a.setPaused(true);
  assert.equal(ctx.suspended, 1);
  const resumed = ctx.resumed;
  a.play('crash');
  assert.equal(ctx.resumed, resumed);
  a.setPaused(false);
  assert.equal(ctx.resumed, resumed + 1);
  assert.ok(a.graph());
});
