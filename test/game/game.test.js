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
  const { game, update, drawEntities, startRace } = createGame({ startRaceNumber: 6, seed: 3 });
  for (let i = 0; i < 600; i++) update(1 / 60);
  drawEntities(noop);
  assert.ok(game.manager.obstacles.length > 0);
  game.manager.clear();
  assert.equal(game.manager.obstacles.length, 0);
  startRace(2);
  assert.equal(game.manager.obstacles.length, 1);
});

test('destroyed car is recovered by helicopter and drives again', () => {
  const { game, update } = createGame({ startRaceNumber: 1, seed: 5 });
  const car = game.cars[0];
  // Find a point inside a wall by scanning the field, then hit it at speed.
  let spot = null;
  for (let y = 4; y < 720 && !spot; y += 8) {
    for (let x = 4; x < 960 && !spot; x += 8) {
      if (game.world.classify(x, y, 8).type === 'wall') spot = { x, y };
    }
  }
  assert.ok(spot, 'circuit has a wall');
  const hit = game.world.classify(spot.x, spot.y, 8);
  car.x = spot.x; car.y = spot.y; car.speed = 400;
  car.vx = -hit.nx * 400; car.vy = -hit.ny * 400; // straight into the wall
  for (let i = 0; i < 5 && !car.recovery; i++) update(1 / 60);
  assert.ok(car.recovery, 'car entered helicopter recovery');
  assert.equal(car.state, 'destroyed');
  for (let i = 0; i < 60 * 4 && car.recovery; i++) update(1 / 60);
  assert.equal(car.recovery, null);
  assert.equal(car.state, 'running');
});

test('destroyed cars are not passed to the obstacle manager', () => {
  const { game, update } = createGame({ startRaceNumber: 1, seed: 5 });
  const seen = [];
  game.manager.update = (dt, cars) => seen.push(cars.map((c) => c.id));
  game.cars[1].state = 'destroyed';
  game.cars[1].recovery = null;
  update(1 / 60);
  assert.ok(seen[0].length > 0);
  assert.ok(!seen[0].includes(game.cars[1].id));
});

test('multi-human race creates one car per human and reports a result for each', () => {
  const results = [];
  const { game, startRace, update } = createGame({ seed: 2, onRaceEnd: (r) => results.push(r) });
  startRace(1, [0, 1, 2]);
  assert.equal(game.cars.length, 4);
  assert.deepEqual(game.race.cars.filter((c) => c.kind === 'human').map((c) => c.playerId), [0, 1, 2]);
  game.race.time = 1e6;
  update(1 / 60);
  assert.equal(results.length, 1);
  assert.deepEqual(results[0].players.map((p) => p.playerId), [0, 1, 2]);
});

test('obstacle contacts are forwarded to onEvent as controlLost', () => {
  const events = [];
  const { game, update } = createGame({ startRaceNumber: 2, seed: 1, onEvent: (e) => events.push(e) });
  const oil = game.manager.obstacles[0];
  game.cars[0].x = oil.x; game.cars[0].y = oil.y; game.cars[0].speed = 0;
  update(1 / 60);
  const lost = events.filter((e) => e.type === 'controlLost' && e.carId === game.cars[0].id);
  assert.equal(lost.length, 1);
  assert.equal(lost[0].kind, 'oil');
});

test('a human car collects a wrench and the HUD frame reports the count', async () => {
  const { createUpgradeState } = await import('../../js/upgrades.js');
  const up = createUpgradeState(1);
  const { game, update, frame } = createGame({ startRaceNumber: 1, seed: 5, getUpgrades: () => up });
  const w = game.race.wrenches[0];
  game.cars[0].x = w.x; game.cars[0].y = w.y;
  update(1 / 60);
  assert.equal(w.taken, true);
  assert.equal(up.players[0].wrenches, 1);
  assert.ok(frame());
});
