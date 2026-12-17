import test from 'node:test';
import assert from 'node:assert/strict';
import { createDriver, MAX_SPEED, DEFAULT_SKILL } from '../../src/ai/driver.js';
import { clamp } from '../../src/ai/math.js';

const still = (o = {}) => ({ x: 0, y: 0, heading: 0, speed: 0, ...o });

function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

test('straight ahead: steer ~0, throttle 1', () => {
  const d = createDriver({ line: [{ x: 100, y: 0 }, { x: 200, y: 0 }] });
  const r = d.update(still(), 0.016);
  assert.ok(Math.abs(r.steer) < 1e-9);
  assert.equal(r.throttle, 1);
});

test('target left gives steer < 0, right gives steer > 0', () => {
  // heading 0 = +x; y is down on screen, so y<0 is left.
  const left = createDriver({ line: [{ x: 100, y: -100 }, { x: 200, y: -100 }] });
  const right = createDriver({ line: [{ x: 100, y: 100 }, { x: 200, y: 100 }] });
  assert.ok(left.update(still(), 0.016).steer < 0);
  assert.ok(right.update(still(), 0.016).steer > 0);
});

test('steer magnitude saturates for large errors and is proportional for small', () => {
  const behind = createDriver({ line: [{ x: -100, y: 1 }, { x: -200, y: 1 }] });
  assert.equal(behind.update(still(), 0.016).steer, 1);
  const small = createDriver({ line: [{ x: 100, y: 10 }, { x: 200, y: 10 }] });
  const s = small.update(still(), 0.016).steer;
  assert.ok(s > 0 && s < 0.5);
});

test('advances index on arrival and wraps around', () => {
  const line = [{ x: 0, y: 100 }, { x: 100, y: 100 }, { x: 100, y: 0 }];
  const d = createDriver({ line });
  assert.equal(d.nextIndex, 0);
  d.update(still({ x: 0, y: 100 }), 0.016);
  assert.equal(d.nextIndex, 1);
  d.update(still({ x: 100, y: 100 }), 0.016);
  assert.equal(d.nextIndex, 2);
  d.update(still({ x: 100, y: 0 }), 0.016);
  assert.equal(d.nextIndex, 0);
  d.update(still({ x: 500, y: 500 }), 0.016);
  assert.equal(d.nextIndex, 0, 'does not go backwards');
  d.update(still({ x: 100, y: 100 }), 0.016);
  d.reset();
  assert.equal(d.nextIndex, 0);
});

test('throttle 1 below desiredSpeed, drops above it', () => {
  const line = [{ x: 1000, y: 0, targetSpeed: 100 }, { x: 2000, y: 0, targetSpeed: 100 }];
  const d = createDriver({ line });
  assert.equal(d.update(still({ speed: 50 }), 0.016).throttle, 1);
  const a = d.update(still({ speed: 110 }), 0.016).throttle;
  const b = d.update(still({ speed: 150 }), 0.016).throttle;
  assert.ok(a < 1 && a > 0);
  assert.ok(b < a);
  assert.equal(d.update(still({ speed: 400 }), 0.016).throttle, 0);
});

test('missing targetSpeed uses the skill cap', () => {
  const line = [{ x: 1000, y: 0 }, { x: 2000, y: 0 }];
  const d = createDriver({ line, skill: { maxSpeedFactor: 0.5 } });
  assert.equal(d.update(still({ speed: MAX_SPEED * 0.4 }), 0.016).throttle, 1);
  assert.ok(d.update(still({ speed: MAX_SPEED * 0.6 }), 0.016).throttle < 1);
});

test('reads schema-format speed fraction (0..1 of base top speed)', () => {
  const line = [{ x: 1000, y: 0, speed: 0.5 }, { x: 2000, y: 0, speed: 1 }];
  const d = createDriver({ line, skill: { maxSpeedFactor: 1 } });
  assert.equal(d.update(still({ speed: MAX_SPEED * 0.4 }), 0.016).throttle, 1);
  assert.ok(d.update(still({ speed: MAX_SPEED * 0.6 }), 0.016).throttle < 1);
});

test('MAX_SPEED is the 240 px/s base and factors 0.8 and 1.0 differ', () => {
  assert.equal(MAX_SPEED, 240);
  const line = [{ x: 1000, y: 0 }, { x: 2000, y: 0 }];
  const speed = 215;
  const t = f => createDriver({ line, skill: { maxSpeedFactor: f } }).update(still({ speed }), 0.016).throttle;
  assert.ok(t(0.8) < t(1.0));
});

test('brakes when the angle error is large', () => {
  const line = [{ x: 1000, y: 0 }, { x: 2000, y: 0 }];
  const turned = [{ x: 0, y: 1000 }, { x: 0, y: 2000 }];
  const speed = MAX_SPEED * DEFAULT_SKILL.maxSpeedFactor * 0.9;
  const ahead = createDriver({ line }).update(still({ speed }), 0.016).throttle;
  const sharp = createDriver({ line: turned }).update(still({ speed }), 0.016).throttle;
  assert.equal(ahead, 1);
  assert.ok(sharp < ahead);
});

test('steerNoise uses the injected rng', () => {
  const line = [{ x: 100, y: 0 }, { x: 200, y: 0 }];
  const d = createDriver({ line, skill: { steerNoise: 0.2 }, rng: () => 1 });
  assert.ok(Math.abs(d.update(still(), 0.016).steer - 0.2) < 1e-9);
});

test('simulated car completes a lap on a square loop within a corridor', () => {
  const S = 600, step = 50;
  const line = [];
  for (let i = 0; i < S; i += step) line.push({ x: i, y: 0 });
  for (let i = 0; i < S; i += step) line.push({ x: S, y: i });
  for (let i = 0; i < S; i += step) line.push({ x: S - i, y: S });
  for (let i = 0; i < S; i += step) line.push({ x: 0, y: S - i });
  const n = line.length;
  const d = createDriver({ line, skill: { maxSpeedFactor: 0.35 } });
  const car = { x: 0, y: 0, heading: 0, speed: 0 };
  const dt = 1 / 60, turnRate = 3, accel = 200;
  let maxDev = 0, laps = 0, prev = 0, progress = 0;
  const maxSteps = 60 * 40;
  let steps = 0;
  for (; steps < maxSteps && progress < n; steps++) {
    const { steer, throttle } = d.update(car, dt);
    car.heading += steer * turnRate * dt;
    car.speed = clamp(car.speed + (throttle * accel - (1 - throttle) * accel) * dt, 0, MAX_SPEED);
    car.x += Math.cos(car.heading) * car.speed * dt;
    car.y += Math.sin(car.heading) * car.speed * dt;
    // distance to the square's perimeter
    const dx = Math.min(Math.abs(car.x), Math.abs(car.x - S));
    const dy = Math.min(Math.abs(car.y), Math.abs(car.y - S));
    const inX = car.x > 0 && car.x < S, inY = car.y > 0 && car.y < S;
    const dev = Math.min(inY ? dx : Infinity, inX ? dy : Infinity,
      Math.hypot(Math.min(dx, 1e9), Math.min(dy, 1e9)));
    if (steps > 120) maxDev = Math.max(maxDev, dev);
    if (d.nextIndex < prev) laps++;
    if (d.nextIndex !== prev) progress += (d.nextIndex - prev + n) % n;
    prev = d.nextIndex;
  }
  assert.ok(laps >= 1, `no wrap: steps ${steps} progress ${progress} prev ${prev}`);
  assert.ok(progress >= n - 1, `lap not completed in ${steps} steps (progress ${progress})`);
  assert.ok(maxDev < 60, `left corridor: ${maxDev}`);
});

test('outputs stay in range for random states', () => {
  const rng = seeded(42);
  const line = Array.from({ length: 8 }, () => ({ x: rng() * 1000, y: rng() * 1000, targetSpeed: rng() * 300 }));
  const d = createDriver({ line, skill: { steerNoise: 0.5 }, rng });
  for (let i = 0; i < 2000; i++) {
    const car = { x: rng() * 1000, y: rng() * 1000, heading: (rng() - 0.5) * 20, speed: rng() * 600 };
    const { steer, throttle } = d.update(car, 1 / 60);
    assert.ok(steer >= -1 && steer <= 1);
    assert.ok(throttle >= 0 && throttle <= 1);
  }
});

// --- obstacle avoidance and gate decisions ---

const straight = [{ x: 1000, y: 0 }, { x: 2000, y: 0 }];
const constRng = (v) => {
  const f = () => { f.calls++; return v; };
  f.calls = 0;
  return f;
};

// Minimal kinematic car: heading follows steer, constant speed.
function simulate(driver, world, { steps = 600, speed = 100, start = still({ speed }) } = {}) {
  const car = { ...start };
  const dt = 1 / 60;
  let minDist = Infinity;
  const path = [];
  for (let i = 0; i < steps; i++) {
    const { steer } = driver.update(car, dt, world);
    car.heading += steer * 6 * dt;
    car.x += Math.cos(car.heading) * speed * dt;
    car.y += Math.sin(car.heading) * speed * dt;
    path.push({ x: car.x, y: car.y });
    for (const o of world.obstacles || []) minDist = Math.min(minDist, Math.hypot(car.x - o.x, car.y - o.y));
  }
  return { car, minDist, path };
}

test('successful roll: car steers around an obstacle on its path and clears it', () => {
  const o = { x: 300, y: 0, radius: 20 };
  const d = createDriver({ line: straight, skill: { ...DEFAULT_SKILL, avoidChance: 0.5 }, rng: constRng(0.1) });
  const { minDist } = simulate(d, { obstacles: [o], gate: null }, { steps: 400 });
  assert.ok(minDist > o.radius + 12, `closest approach ${minDist}`);
});

test('failed roll: car does not dodge', () => {
  const o = { x: 300, y: 0, radius: 20 };
  const d = createDriver({ line: straight, skill: { ...DEFAULT_SKILL, avoidChance: 0.5 }, rng: constRng(0.9) });
  const { minDist } = simulate(d, { obstacles: [o] }, { steps: 400 });
  assert.ok(minDist < o.radius);
});

test('each obstacle is rolled once, when it enters the look-ahead distance', () => {
  const rng = constRng(0.1);
  const far = { x: 5000, y: 0, radius: 20 };
  const near = { x: 100, y: 0, radius: 20 };
  const d = createDriver({ line: straight, skill: { ...DEFAULT_SKILL, avoidChance: 0.5 }, rng });
  for (let i = 0; i < 10; i++) d.update(still(), 0.016, { obstacles: [far] });
  assert.equal(rng.calls, 0);
  for (let i = 0; i < 10; i++) d.update(still(), 0.016, { obstacles: [far, near] });
  assert.equal(rng.calls, 1);
});

test('seeded rng gives deterministic roll results', () => {
  const run = () => {
    const d = createDriver({ line: straight, skill: { ...DEFAULT_SKILL, avoidChance: 0.5 }, rng: seeded(7) });
    return d.update(still(), 0.016, { obstacles: [{ x: 100, y: 0, radius: 20 }] }).steer;
  };
  assert.equal(run(), run());
});

test('blocked on both sides lifts the throttle', () => {
  const d = createDriver({ line: straight, skill: { ...DEFAULT_SKILL, avoidChance: 1 }, rng: constRng(0) });
  const r = d.update(still(), 0.016, {
    obstacles: [{ x: 100, y: -22, radius: 15 }, { x: 100, y: 22, radius: 15 }],
  });
  assert.ok(r.throttle < 1);
});

// Main line runs along y=0; the shortcut leaves it at x=400 and runs along y=-150.
const mainLine = [
  { x: 100, y: 0 }, { x: 400, y: 0 }, { x: 700, y: 0 }, { x: 1000, y: 0 }, { x: 1000, y: 300 }, { x: 0, y: 300 },
];
const shortcut = [{ x: 450, y: -60 }, { x: 550, y: -150 }, { x: 700, y: -150 }, { x: 800, y: -60 }];
const gateWorld = (open) => ({ obstacles: [], gate: { open, entry: { x: 400, y: 0 }, line: shortcut } });
const gateSkill = { ...DEFAULT_SKILL, gateChance: 0.5 };

test('gate open and roll succeeds: follows the shortcut and rejoins the main line', () => {
  const d = createDriver({ line: mainLine, skill: gateSkill, rng: constRng(0.1) });
  const { path } = simulate(d, gateWorld(true), { steps: 900, speed: 100, start: still({ x: 300, speed: 100 }) });
  assert.ok(path.some((p) => p.y < -100), 'went through the shortcut');
  assert.ok(d.nextIndex >= 3, `rejoined ahead of the shortcut, nextIndex=${d.nextIndex}`);
});

test('gate closed or failed roll: stays on the main line', () => {
  const closed = createDriver({ line: mainLine, skill: gateSkill, rng: constRng(0.1) });
  let r = simulate(closed, gateWorld(false), { steps: 400, start: still({ x: 300, speed: 100 }) });
  assert.ok(r.path.every((p) => p.y > -60));
  const failed = createDriver({ line: mainLine, skill: gateSkill, rng: constRng(0.9) });
  r = simulate(failed, gateWorld(true), { steps: 400, start: still({ x: 300, speed: 100 }) });
  assert.ok(r.path.every((p) => p.y > -60));
});

test('gate roll happens once per approach', () => {
  const rng = constRng(0.9);
  const d = createDriver({ line: mainLine, skill: gateSkill, rng });
  for (let i = 0; i < 20; i++) d.update(still({ x: 300 }), 0.016, gateWorld(true));
  assert.equal(rng.calls, 1);
});

test('gate: a car past the entry does not roll or turn back; leaving and returning rolls afresh', () => {
  const rng = constRng(0.1);
  const d = createDriver({ line: mainLine, skill: gateSkill, rng });
  const past = still({ x: 520 });
  d.update(past, 0.016, gateWorld(true));
  assert.equal(rng.calls, 0);
  d.update(still({ x: 100 }), 0.016, gateWorld(true)); // outside the zone: approach over
  d.update(still({ x: 300 }), 0.016, gateWorld(true)); // new approach
  assert.equal(rng.calls, 1);
});

test('gate closing before the entry cancels the decision', () => {
  const d = createDriver({ line: mainLine, skill: gateSkill, rng: constRng(0.1) });
  const car = still({ x: 250 });
  // Decided to take: aims at the entry (400,0) rather than the main line target.
  d.update(car, 0.016, gateWorld(true));
  d.update(car, 0.016, gateWorld(false));
  const arriving = still({ x: 399 });
  d.update(arriving, 0.016, gateWorld(false));
  const r = simulate(d, gateWorld(false), { steps: 200, start: still({ x: 399, speed: 100 }) });
  assert.ok(r.path.every((p) => p.y > -60), 'did not enter the shortcut');
});

test('gate: null behaves like no world', () => {
  const line = [{ x: 100, y: 50 }, { x: 200, y: 50 }];
  const a = createDriver({ line }).update(still(), 0.016);
  const b = createDriver({ line }).update(still(), 0.016, { obstacles: [], gate: null });
  assert.deepEqual(a, b);
});
