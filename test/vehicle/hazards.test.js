import test from 'node:test';
import assert from 'node:assert';
import { createCar } from '../../src/vehicle/car.js';
import { stepCar } from '../../src/vehicle/dynamics.js';
import { stepCars } from '../../src/vehicle/collision.js';
import { applyObstacles, isControllable } from '../../src/vehicle/hazards.js';
import { CAR_RADIUS, DT } from '../../src/vehicle/constants.js';

const openWorld = { classify: () => ({ type: 'road' }) };
const wallWorld = (wallX) => ({
  classify(x, y, r) {
    const depth = x + r - wallX;
    return depth > 0 ? { type: 'wall', nx: -1, ny: 0, depth } : { type: 'road' };
  },
});
const oil = (x = 0, y = 0, radius = 10) => ({ id: 'o', kind: 'oil', x, y, radius });
const tornado = (x = 0, y = 0, radius = 10) => ({ id: 't', kind: 'tornado', x, y, radius });

function moving(speed = 100, x = 0) {
  const c = createCar({ id: 'a', x, y: 0 });
  c.speed = speed; c.vx = speed;
  return c;
}

test('overlap detection at the boundary', () => {
  const reach = 10 + CAR_RADIUS;
  const on = createCar({ id: 'a', x: reach });
  assert.ok(applyObstacles(on, [oil()]));
  const off = createCar({ id: 'a', x: reach + 0.01 });
  assert.strictEqual(applyObstacles(off, [oil()]), null);
  assert.strictEqual(off.controlLossTimer, 0);
  assert.ok(isControllable(off));
});

test('oil: timer set, input ignored, low traction, control returns after 1.5 s', () => {
  const c = moving(100);
  const ev = stepCars({ cars: [c], world: openWorld, dt: DT, obstacles: [oil()] });
  assert.deepStrictEqual(ev, [{ type: 'controlLost', carId: 'a', kind: 'oil' }]);
  assert.strictEqual(c.controlLossTimer, 1.5);
  assert.strictEqual(isControllable(c), false);

  const h = c.heading;
  stepCar(c, { steer: 1, throttle: 1 }, DT);
  assert.strictEqual(c.heading, h);
  assert.ok(c.speed < 100); // coasting, throttle ignored

  // low traction: velocity direction barely follows a changed heading
  const d = moving(100); d.heading = Math.PI / 2; d.controlLossTimer = 1.5; d.controlLossKind = 'oil';
  const n = moving(100); n.heading = Math.PI / 2;
  stepCar(d, {}, DT); stepCar(n, {}, DT);
  assert.ok(d.vy < n.vy / 5);

  for (let i = 0; i < 89; i++) stepCar(c, { steer: 1, throttle: 1 }, DT);
  assert.strictEqual(c.controlLossTimer, 0);
  assert.strictEqual(c.controlLossKind, null);
  assert.ok(isControllable(c));
  const h2 = c.heading;
  stepCar(c, { steer: 1, throttle: 1 }, DT);
  assert.notStrictEqual(c.heading, h2);
});

test('tornado: spins heading and cuts speed 40% once', () => {
  const c = moving(100);
  applyObstacles(c, [tornado()]);
  assert.strictEqual(c.speed, 60);
  assert.strictEqual(c.vx, 60);
  assert.strictEqual(c.controlLossTimer, 1.5);
  const h = c.heading;
  stepCar(c, { steer: -1, throttle: 1 }, DT);
  assert.ok(Math.abs(c.heading - h - 12 * DT) < 1e-9);
  applyObstacles(c, [tornado()]);
  assert.ok(c.speed < 60); // no second cut
  assert.ok(c.speed > 36);
});

test('second contact refreshes without stacking and emits no second event', () => {
  const c = moving(100);
  const events = [];
  for (let i = 0; i < 5; i++) {
    events.push(...stepCars({ cars: [c], world: openWorld, dt: DT, obstacles: [oil(c.x, 0, 1000)] }));
  }
  assert.strictEqual(events.length, 1);
  assert.strictEqual(c.controlLossTimer, 1.5);

  c.controlLossTimer = 0.5;
  assert.strictEqual(applyObstacles(c, [tornado(c.x, c.y)]), null);
  assert.strictEqual(c.controlLossTimer, 1.5);
  assert.strictEqual(c.controlLossKind, 'tornado');
  c.controlLossTimer = 1.5;
  applyObstacles(c, [oil(c.x, c.y)]);
  assert.strictEqual(c.controlLossTimer, 1.5);
});

test('destroyed cars ignore obstacles', () => {
  const c = createCar({ id: 'a' });
  c.state = 'destroyed';
  assert.strictEqual(applyObstacles(c, [oil()]), null);
  assert.strictEqual(c.controlLossTimer, 0);
});

test('control-lost car can still be destroyed by a wall', () => {
  const c = moving(200, 90);
  c.controlLossTimer = 1.5; c.controlLossKind = 'oil';
  c.vx = 200;
  const ev = stepCars({ cars: [c], world: wallWorld(100), dt: DT });
  assert.strictEqual(ev[0].type, 'destroyed');
  assert.strictEqual(c.state, 'destroyed');
});

test('no obstacles: dynamics unchanged', () => {
  const a = createCar({ id: 'a' });
  const b = createCar({ id: 'a' });
  for (let i = 0; i < 120; i++) {
    const input = { steer: Math.sin(i / 10), throttle: 1 };
    stepCar(a, input, DT);
    stepCars({ cars: [b], inputs: { a: input }, world: openWorld, dt: DT });
  }
  assert.deepStrictEqual(a, b);
  assert.strictEqual(b.controlLossTimer, 0);
});
