import { test } from 'node:test';
import assert from 'node:assert';
import { FixedStepLoop } from '../src/core/loop.js';

const S = 1 / 60;
function make(opts = {}) {
  const log = { updates: 0, alphas: [] };
  const loop = new FixedStepLoop({
    update: () => log.updates++,
    render: (a) => log.alphas.push(a),
    ...opts,
  });
  return { loop, log };
}

test('one step of time gives 1 update', () => {
  const { loop, log } = make();
  loop.advance(S);
  assert.equal(log.updates, 1);
});

test('half step gives 0 updates and carries over', () => {
  const { loop, log } = make();
  loop.advance(S * 0.5);
  assert.equal(log.updates, 0);
  loop.advance(S * 0.5);
  assert.equal(log.updates, 1);
});

test('3.5 steps gives 3 updates, then 0.5 more gives 1', () => {
  const { loop, log } = make();
  loop.advance(S * 3.5);
  assert.equal(log.updates, 3);
  loop.advance(S * 0.5);
  assert.equal(log.updates, 4);
});

test('uneven frame splits give exactly floor(total/step) updates', () => {
  for (const total of [60, 100, 1000]) {
    const { loop, log } = make({ maxStepsPerFrame: 1e9 });
    const parts = [0.3, 0.7, 0.1, 0.9, 0.5];
    let done = 0;
    for (let i = 0; done < total; i++) {
      const n = Math.min(parts[i % parts.length], total - done);
      loop.advance(n * S);
      done += n;
    }
    assert.equal(log.updates, Math.floor(total + 1e-6));
    for (const a of log.alphas) assert.ok(a >= 0 && a < 1);
  }
});

test('large gap is capped and leftover dropped', () => {
  const { loop, log } = make();
  loop.advance(10);
  assert.equal(log.updates, 5);
  assert.equal(log.alphas[0], 0);
  loop.advance(0);
  assert.equal(log.updates, 5);
});

test('render once per advance with expected alpha in [0,1)', () => {
  const { loop, log } = make();
  loop.advance(S * 1.25);
  loop.advance(0);
  assert.equal(log.alphas.length, 2);
  assert.ok(Math.abs(log.alphas[0] - 0.25) < 1e-9);
  assert.ok(Math.abs(log.alphas[1] - 0.25) < 1e-9);
  for (const a of log.alphas) assert.ok(a >= 0 && a < 1);
});

test('start/stop with fake raf and clock', () => {
  const { loop, log } = make();
  let cb = null;
  let id = 0;
  const cancelled = [];
  const cancel = (h) => { cancelled.push(h); cb = null; };
  const raf = (f) => { cb = f; return ++id; };
  let t = 0;
  loop.start(raf, () => t, cancel);
  t = 1000 / 60;
  cb(t);
  assert.equal(log.updates, 1);
  assert.equal(log.alphas.length, 1);
  loop.stop();
  assert.equal(cb, null);
  assert.equal(cancelled.length, 1);
});

test('stop prevents a frame already dispatched from running', () => {
  const { loop, log } = make();
  let cb = null;
  loop.start((f) => { cb = f; return 1; }, () => 0);
  const pending = cb;
  loop.stop();
  pending(1000);
  assert.equal(log.alphas.length, 0);
});

test('frame delta is clamped to 0.25s', () => {
  const { loop, log } = make({ maxStepsPerFrame: 100 });
  let cb = null;
  loop.start((f) => { cb = f; return 1; }, () => 0);
  cb(60000);
  assert.equal(log.updates, 15);
});
