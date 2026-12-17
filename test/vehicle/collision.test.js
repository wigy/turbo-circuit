import test from 'node:test';
import assert from 'node:assert';
import { createCar } from '../../src/vehicle/car.js';
import { DESTROY_SPEED } from '../../src/vehicle/constants.js';
import {
  resolveWorld, resolveCars, stepCars, respawnCar,
} from '../../src/vehicle/collision.js';

// Fake world: a wall occupying x >= wallX (normal -x), optional void for y > voidY.
function fakeWorld({ wallX = Infinity, voidY = Infinity } = {}) {
  return {
    classify(x, y, r) {
      if (y > voidY) return { type: 'void' };
      const depth = x + r - wallX;
      if (depth > 0) return { type: 'wall', nx: -1, ny: 0, depth };
      return { type: 'road' };
    },
  };
}

function carAt(vx, vy, x = 100) {
  const c = createCar({ id: 'a', x, y: 0 });
  c.vx = vx; c.vy = vy; c.speed = Math.hypot(vx, vy);
  return c;
}

test('threshold is 144', () => assert.strictEqual(DESTROY_SPEED, 144));

test('below threshold bounces and stays running', () => {
  const c = carAt(100, 0, 95);
  const ev = resolveWorld(c, fakeWorld({ wallX: 100 }));
  assert.strictEqual(ev, null);
  assert.strictEqual(c.state, 'running');
  assert.ok(Math.abs(c.vx + 30) < 1e-9);
  assert.ok(c.x + 8 <= 100 + 1e-9);
  assert.ok(c.speed < 100);
});

test('at and above threshold destroys', () => {
  for (const v of [144, 200]) {
    const c = carAt(v, 0, 95);
    const ev = resolveWorld(c, fakeWorld({ wallX: 100 }));
    assert.strictEqual(c.state, 'destroyed');
    assert.strictEqual(ev.cause, 'wall');
  }
  const c = carAt(143.9, 0, 95);
  assert.strictEqual(resolveWorld(c, fakeWorld({ wallX: 100 })), null);
});

test('sliding along wall at full speed is safe', () => {
  const c = carAt(10, 240, 95);
  assert.strictEqual(resolveWorld(c, fakeWorld({ wallX: 100 })), null);
  assert.strictEqual(c.state, 'running');
  assert.ok(Math.abs(c.vy - 216) < 1e-9);
  assert.ok(Math.abs(c.vx + 3) < 1e-9);
});

test('oblique hit uses normal component only', () => {
  const safe = carAt(100, 200, 95); // vn = 100
  assert.strictEqual(resolveWorld(safe, fakeWorld({ wallX: 100 })), null);
  const bad = carAt(150, 10, 95); // vn = 150
  assert.ok(resolveWorld(bad, fakeWorld({ wallX: 100 })));
});

test('void destroys with cause fall', () => {
  const c = createCar({ id: 'a', x: 0, y: 50 });
  const ev = resolveWorld(c, fakeWorld({ voidY: 10 }));
  assert.deepStrictEqual(ev, {
    type: 'destroyed', carId: 'a', cause: 'fall', x: 0, y: 50, heading: 0,
  });
  assert.strictEqual(c.state, 'destroyed');
});

test('closed gate acts as wall, open gate lets car pass', () => {
  let closed = true;
  const world = { classify: (x, y, r) => (closed && x + r > 100
    ? { type: 'wall', nx: -1, ny: 0, depth: x + r - 100 } : { type: 'road' }) };
  const a = carAt(50, 0, 95);
  stepCars({ cars: [a], world, dt: 1 / 60 });
  assert.ok(a.x + 8 <= 100 + 1e-9);
  closed = false;
  const b = carAt(50, 0, 95);
  stepCars({ cars: [b], world, dt: 1 / 60 });
  assert.ok(b.x > 95);
  assert.strictEqual(b.state, 'running');
});

test('car-car separation and momentum, no destruction', () => {
  const a = createCar({ id: 'a', x: 0, y: 0 });
  const b = createCar({ id: 'b', x: 10, y: 0 });
  a.vx = 100; a.speed = 100;
  resolveCars([a, b]);
  assert.ok(Math.abs(b.x - a.x - 16) < 1e-9);
  assert.ok(Math.abs(a.vx - 25) < 1e-9);
  assert.ok(Math.abs(b.vx - 75) < 1e-9);
  assert.strictEqual(a.state, 'running');
  assert.strictEqual(b.state, 'running');
});

test('destroyed cars are skipped, respawn resets', () => {
  const world = fakeWorld({ wallX: 100 });
  const c = carAt(200, 0, 95);
  const other = createCar({ id: 'o', x: 95, y: 5 });
  const events = stepCars({ cars: [c], world, dt: 0 });
  assert.strictEqual(events.length, 1);
  const x = c.x;
  const again = stepCars({ cars: [c, other], inputs: { a: { throttle: 1 } }, world, dt: 1 / 60 });
  assert.deepStrictEqual(again, []);
  assert.strictEqual(c.x, x);
  assert.strictEqual(other.y, 5); // not pushed by destroyed car
  respawnCar(c, { x: 5, y: 6, heading: 1 });
  assert.deepStrictEqual(
    [c.state, c.x, c.y, c.heading, c.vx, c.vy, c.speed, c.controlLossTimer],
    ['running', 5, 6, 1, 0, 0, 0, 0],
  );
  stepCars({ cars: [c], inputs: { a: { throttle: 1 } }, world, dt: 1 / 60 });
  assert.ok(c.speed > 0);
});
