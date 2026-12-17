import test from 'node:test';
import assert from 'node:assert/strict';
import { createInput } from '../src/input/input.js';
import { KEY_SETS } from '../src/input/keysets.js';

function fakeTarget() {
  const h = new Map();
  return {
    add: 0, remove: 0,
    addEventListener(t, f) { this.add++; if (!h.has(t)) h.set(t, new Set()); h.get(t).add(f); },
    removeEventListener(t, f) { this.remove++; h.get(t)?.delete(f); },
    emit(t, e = {}) { for (const f of [...(h.get(t) ?? [])]) f(e); },
    count() { let n = 0; for (const s of h.values()) n += s.size; return n; },
  };
}
const down = (t, code, extra = {}) => t.emit('keydown', { code, preventDefault() {}, ...extra });
const up = (t, code) => t.emit('keyup', { code, preventDefault() {} });
const setup = (n = 1) => { const t = fakeTarget(); const i = createInput(t); i.setPlayerCount(n); return [t, i]; };
const run = (i, secs) => { for (let k = 0; k < 20; k++) i.update(secs / 20); };

test('keydown then update gives steering and throttle', () => {
  const [t, i] = setup();
  down(t, 'KeyD'); down(t, 'KeyW');
  run(i, 0.25);
  assert.equal(i.getControls(0).steering, 1);
  assert.ok(i.getControls(0).throttle > 0.5);
  down(t, 'KeyD');
  up(t, 'KeyD'); down(t, 'KeyA');
  run(i, 1);
  assert.equal(i.getControls(0).steering, -1);
});

test('keyup returns to 0', () => {
  const [t, i] = setup();
  down(t, 'KeyD'); down(t, 'KeyW'); run(i, 1);
  up(t, 'KeyD'); up(t, 'KeyW'); run(i, 1);
  assert.deepEqual(i.getControls(0), { steering: 0, throttle: 0 });
});

test('both keys held gives steering 0', () => {
  const [t, i] = setup();
  down(t, 'KeyA'); down(t, 'KeyD'); run(i, 1);
  assert.equal(i.getControls(0).steering, 0);
});

test('three players are independent', () => {
  const [t, i] = setup(3);
  down(t, KEY_SETS[0].right); down(t, KEY_SETS[0].accelerate);
  down(t, KEY_SETS[1].left);
  down(t, KEY_SETS[2].right); down(t, KEY_SETS[2].accelerate);
  run(i, 1);
  assert.deepEqual(i.getControls(0), { steering: 1, throttle: 1 });
  assert.deepEqual(i.getControls(1), { steering: -1, throttle: 0 });
  assert.deepEqual(i.getControls(2), { steering: 1, throttle: 1 });
  up(t, KEY_SETS[0].right); run(i, 1);
  assert.equal(i.getControls(0).steering, 0);
  assert.equal(i.getControls(2).steering, 1);
});

test('inactive slots return zeros and their keys are ignored', () => {
  const [t, i] = setup(1);
  for (const k of [...Object.values(KEY_SETS[1]), ...Object.values(KEY_SETS[2])]) down(t, k);
  run(i, 1);
  for (const p of [1, 2]) assert.deepEqual(i.getControls(p), { steering: 0, throttle: 0 });
  i.setPlayerCount(2);
  run(i, 1);
  assert.deepEqual(i.getControls(1), { steering: 0, throttle: 0 });
});

test('invalid players return zeros', () => {
  const [, i] = setup(3);
  for (const p of [-1, 3, 1.5, NaN, undefined, '0']) {
    assert.deepEqual(i.getControls(p), { steering: 0, throttle: 0 });
  }
});

test('setPlayerCount rejects 0, 4 and non-integers', () => {
  const [, i] = setup();
  for (const n of [0, 4, 1.5, NaN, '2', undefined]) assert.throws(() => i.setPlayerCount(n), RangeError);
  assert.equal(i.getPlayerCount(), 1);
});

test('changing the player count resets state', () => {
  const [t, i] = setup(2);
  down(t, 'KeyD'); run(i, 1);
  i.setPlayerCount(2);
  assert.equal(i.getControls(0).steering, 0);
  run(i, 1);
  assert.equal(i.getControls(0).steering, 0);
});

test('reset clears keys and smoothing', () => {
  const [t, i] = setup();
  down(t, 'KeyD'); run(i, 1); i.reset(); run(i, 1);
  assert.equal(i.getControls(0).steering, 0);
});

test('blur clears keys', () => {
  const [t, i] = setup();
  down(t, 'KeyW'); run(i, 1);
  t.emit('blur');
  run(i, 1);
  assert.equal(i.getControls(0).throttle, 0);
});

test('repeat flag is ignored', () => {
  const [t, i] = setup();
  down(t, 'KeyD'); up(t, 'KeyD');
  down(t, 'KeyD', { repeat: true });
  run(i, 1);
  assert.equal(i.getControls(0).steering, 0);
});

test('preventDefault only for bound keys of active sets', () => {
  const [t] = setup(1);
  let n = 0;
  const e = (code) => t.emit('keydown', { code, preventDefault() { n++; } });
  e('KeyW'); assert.equal(n, 1);
  e('KeyQ'); assert.equal(n, 1);
  e('ArrowUp'); assert.equal(n, 1);
});

test('destroy removes listeners', () => {
  const [t, i] = setup();
  assert.equal(t.count(), 3);
  i.destroy();
  assert.equal(t.count(), 0);
  down(t, 'KeyD'); run(i, 1);
  assert.equal(i.getControls(0).steering, 0);
});

test('getControls returns a fresh object and is read-only', () => {
  const [t, i] = setup();
  down(t, 'KeyD'); i.update(0.05);
  const a = i.getControls(0);
  const b = i.getControls(0);
  assert.notEqual(a, b);
  assert.deepEqual(a, b);
  a.steering = 99;
  assert.equal(i.getControls(0).steering, b.steering);
});
