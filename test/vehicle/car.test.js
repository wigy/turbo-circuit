import test from 'node:test';
import assert from 'node:assert';
import { createCar } from '../../src/vehicle/car.js';

test('createCar defaults', () => {
  const c = createCar({ id: 'a', x: 1, y: 2, heading: 0.5 });
  assert.deepStrictEqual(c, {
    id: 'a', x: 1, y: 2, vx: 0, vy: 0, heading: 0.5, speed: 0,
    stats: { traction: 1, acceleration: 1, topSpeed: 1 },
    state: 'running', controlLossTimer: 0, controlLossKind: null,
  });
});

test('createCar merges partial stats', () => {
  const c = createCar({ id: 'a', stats: { topSpeed: 2 } });
  assert.deepStrictEqual(c.stats, { traction: 1, acceleration: 1, topSpeed: 2 });
});
