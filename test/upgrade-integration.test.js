import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createUpgradeState, addWrench } from '../js/upgrades.js';
import { createShop, handleKey } from '../js/shop.js';
import { createCar } from '../src/vehicle/index.js';

test('a car built after buying topSpeed has the scaled top speed', () => {
  const up = createUpgradeState(3);
  addWrench(up, 0, 3);
  const shop = createShop(up, [0]);
  handleKey(shop, 0, 'accelerate'); // traction first; move to topSpeed
  assert.equal(up.players[0].levels.traction, 1);
  addWrench(up, 0, 3);
  handleKey(shop, 0, 'left'); handleKey(shop, 0, 'left'); // Done -> topSpeed
  handleKey(shop, 0, 'accelerate');
  const car = createCar({ id: 'a', levels: up.players[0].levels });
  assert.ok(Math.abs(car.stats.topSpeed - 1.1) < 1e-9);
  assert.ok(Math.abs(car.stats.traction - 1.1) < 1e-9);
  assert.equal(car.stats.acceleration, 1);
});

test('createCar without levels keeps default stats', () => {
  assert.deepEqual(createCar({ id: 'b' }).stats, { traction: 1, acceleration: 1, topSpeed: 1 });
});
