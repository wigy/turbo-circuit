import test from 'node:test';
import assert from 'node:assert';
import { createCar } from '../../src/vehicle/car.js';
import { stepCar, applyStats } from '../../src/vehicle/dynamics.js';
import { BASE_MAX, DT } from '../../src/vehicle/constants.js';

const run = (car, input, n) => { for (let i = 0; i < n; i++) stepCar(car, input, DT); return car; };

test('speed ceiling at default and raised topSpeed', () => {
  const a = createCar({ id: 1 });
  for (let i = 0; i < 1200; i++) {
    stepCar(a, { steer: 0, throttle: 1 }, DT);
    assert.ok(a.speed <= BASE_MAX + 1e-9);
  }
  assert.ok(Math.abs(a.speed - BASE_MAX) < 1e-9);
  const b = createCar({ id: 2, stats: { topSpeed: 1.5 } });
  run(b, { steer: 0, throttle: 1 }, 1200);
  assert.ok(Math.abs(b.speed - BASE_MAX * 1.5) < 1e-9);
});

test('coasting to a stop never goes negative', () => {
  const c = run(createCar({ id: 1 }), { steer: 0, throttle: 1 }, 300);
  for (let i = 0; i < 1000; i++) {
    stepCar(c, { steer: 0, throttle: 0 }, DT);
    assert.ok(c.speed >= 0);
  }
  assert.strictEqual(c.speed, 0);
});

test('no turning at rest', () => {
  const c = run(createCar({ id: 1, heading: 1 }), { steer: 1, throttle: 0 }, 60);
  assert.strictEqual(c.heading, 1);
});

test('doubling acceleration roughly halves time to a speed', () => {
  const time = (acceleration) => {
    const c = createCar({ id: 1, stats: { acceleration } });
    let n = 0;
    while (c.speed < 120) { stepCar(c, { steer: 0, throttle: 1 }, DT); n++; }
    return n;
  };
  // drag is constant, so the ratio is net of drag (260 vs 100 px/s^2) so about 2.6, not 2
  const ratio = time(1) / time(2);
  assert.ok(ratio > 1.8 && ratio < 2.8, `ratio ${ratio}`);
});

test('higher traction gives smaller slip angle', () => {
  const slip = (traction) => {
    const c = createCar({ id: 1, stats: { traction } });
    run(c, { steer: 0, throttle: 1 }, 120);
    run(c, { steer: 1, throttle: 1 }, 60);
    let d = Math.atan2(c.vy, c.vx) - c.heading;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    return Math.abs(d);
  };
  assert.ok(slip(2) < slip(1));
  assert.ok(slip(1) < slip(0.5));
});

test('deterministic over 600 steps', () => {
  const go = () => {
    const c = createCar({ id: 1, x: 10, y: 20 });
    for (let i = 0; i < 600; i++) {
      stepCar(c, { steer: Math.sin(i / 20), throttle: i % 200 < 150 ? 1 : 0 }, DT);
    }
    return c;
  };
  assert.deepStrictEqual(go(), go());
});

test('applyStats changes behaviour without resetting position', () => {
  const c = run(createCar({ id: 1 }), { steer: 0, throttle: 1 }, 600);
  const { x, y } = c;
  applyStats(c, { topSpeed: 1.5 });
  assert.strictEqual(c.x, x);
  assert.strictEqual(c.y, y);
  assert.strictEqual(c.stats.traction, 1);
  run(c, { steer: 0, throttle: 1 }, 600);
  assert.ok(c.speed > BASE_MAX);
});

test('loseControl disables steering and throttle until the timer ends', async () => {
  const { loseControl, stepCar, createCar } = await import('../../src/vehicle/index.js');
  const car = createCar({ id: 'a' });
  loseControl(car, { duration: 0.5, source: 'oil' });
  stepCar(car, { steer: 1, throttle: 1 }, 0.25);
  assert.equal(car.speed, 0);
  assert.equal(car.heading, 0);
  stepCar(car, { steer: 1, throttle: 1 }, 0.25);
  stepCar(car, { throttle: 1 }, 0.25);
  assert.ok(car.speed > 0);
  assert.equal(car.controlLossKind, null);
});

test('loseControl from a tornado takes 40% of speed once; oil does not', async () => {
  const { loseControl, createCar } = await import('../../src/vehicle/index.js');
  const car = createCar({ id: 'a' });
  car.speed = 100; car.vx = 100; car.vy = 50;
  loseControl(car, { duration: 1.8, source: 'tornado' });
  assert.ok(Math.abs(car.speed - 60) < 1e-9);
  assert.ok(Math.abs(car.vx - 60) < 1e-9);
  loseControl(car, { duration: 1.8, source: 'tornado' }); // already out of control
  assert.ok(Math.abs(car.speed - 60) < 1e-9);
  const c2 = createCar({ id: 'b' });
  c2.speed = 100;
  loseControl(c2, { duration: 1.2, source: 'oil' });
  assert.equal(c2.speed, 100);
});
