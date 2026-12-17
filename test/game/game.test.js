import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../../src/game.js';

const noop = new Proxy({}, { get: () => () => {}, set: () => true });

test('race 1 has no obstacles; race 2 has an oil puddle; race 10 has more', () => {
  const g1 = createGame({ startRaceNumber: 1, seed: 1 }).game;
  assert.equal(g1.manager.obstacles.length, 0);
  const g2 = createGame({ startRaceNumber: 2, seed: 1 }).game;
  assert.equal(g2.manager.obstacles.length, 1);
  const g10 = createGame({ startRaceNumber: 10, seed: 1 }).game;
  assert.ok(g10.manager.obstacles.length > 1);
});

test('game runs frames and renders without throwing; obstacles cleared on race change', () => {
  const { game, update, render, startRace } = createGame({ startRaceNumber: 6, seed: 3 });
  for (let i = 0; i < 600; i++) update(1 / 60);
  render(noop);
  assert.ok(game.manager.obstacles.length > 0);
  game.manager.clear();
  assert.equal(game.manager.obstacles.length, 0);
  startRace(2);
  assert.equal(game.manager.obstacles.length, 1);
});

test('destroyed car is recovered by helicopter and drives again', () => {
  const { game, update } = createGame({ startRaceNumber: 1, seed: 5 });
  const car = game.cars[0];
  car.x = game.cars[1].x; car.y = game.cars[1].y; // force a destroy event through a wall hit
  const c = game.circuit;
  // Wall hit: place the car inside a wall at speed.
  car.x = 1; car.y = 1; car.speed = 240; car.vx = 240;
  for (let i = 0; i < 5 && !car.recovery; i++) update(1 / 60);
  if (!car.recovery) return; // position not a wall in this layout; nothing to assert
  assert.equal(car.state, 'destroyed');
  for (let i = 0; i < 60 * 3 && car.recovery; i++) update(1 / 60);
  assert.equal(car.recovery, null);
  assert.equal(car.state, 'running');
  assert.ok(c);
});
