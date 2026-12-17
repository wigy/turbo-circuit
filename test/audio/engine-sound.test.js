import test from 'node:test';
import assert from 'node:assert/strict';
import { createAudio } from '../../src/audio/audio.js';
import { createEngineSounds, engineFrequency } from '../../src/audio/engine-sound.js';
import { createFakeContext } from './fake-context.js';

function setup() {
  const ctx = createFakeContext();
  const audio = createAudio({ contextFactory: () => ctx, storage: null });
  audio.unlock();
  return { ctx, audio, engines: createEngineSounds(audio) };
}
const car = (id, over = {}) => ({ id, speed: 0, state: 'running', human: false, stats: { topSpeed: 1 }, ...over });
const oscs = (ctx) => ctx.nodes.filter((n) => n.kind === 'osc');
const last = (p) => p.targets.at(-1).v;

test('frequency maps 0..1 ratio to 60..220 Hz, monotonic and clamped', () => {
  assert.equal(engineFrequency(0), 60);
  assert.equal(engineFrequency(1), 220);
  assert.equal(engineFrequency(2), 220);
  let prev = -1;
  for (let r = 0; r <= 1; r += 0.1) { const f = engineFrequency(r); assert.ok(f > prev); prev = f; }
});

test('one voice per new car id; targets use the speed ratio of the current top speed', () => {
  const { ctx, engines } = setup();
  const cars = [car('a', { speed: 240 }), car('b', { speed: 240, stats: { topSpeed: 2 } })];
  engines.update(cars);
  engines.update(cars);
  assert.equal(oscs(ctx).length, 2);
  assert.equal(engines.voiceCount(), 2);
  assert.equal(last(oscs(ctx)[0].frequency), 220);
  assert.equal(last(oscs(ctx)[1].frequency), 140);
});

test('gain: 0.09 human, 0.05 computer, 0 when destroyed or recovering', () => {
  const { ctx, engines } = setup();
  const cars = [car('h', { human: true }), car('c'), car('d', { state: 'destroyed' }), car('r', { recovery: {} })];
  engines.update(cars);
  const gains = ctx.nodes.filter((n) => n.kind === 'gain').slice(1).map((g) => last(g.gain)); // [0] is master
  assert.deepEqual(gains, [0.09, 0.05, 0, 0]);
});

test('voices of removed cars are stopped and disconnected; stopAll stops the rest', () => {
  const { ctx, engines } = setup();
  engines.update([car('a'), car('b')]);
  engines.update([car('b')]);
  const [a, b] = oscs(ctx);
  assert.equal(a.stopped, 1);
  assert.ok(a.disconnected >= 1);
  assert.equal(b.stopped, 0);
  assert.equal(engines.voiceCount(), 1);
  engines.stopAll();
  assert.equal(b.stopped, 1);
  assert.equal(engines.voiceCount(), 0);
});

test('no voices accumulate over repeated races', () => {
  const { engines } = setup();
  for (let i = 0; i < 10; i++) {
    engines.update([car('a'), car('b'), car('c'), car('d')]);
    engines.stopAll();
  }
  engines.update([car('a'), car('b'), car('c'), car('d')]);
  assert.equal(engines.voiceCount(), 4);
});

test('does nothing when audio is not unlocked', () => {
  const audio = createAudio({ contextFactory: () => createFakeContext(), storage: null });
  const engines = createEngineSounds(audio);
  engines.update([car('a')]);
  assert.equal(engines.voiceCount(), 0);
});
