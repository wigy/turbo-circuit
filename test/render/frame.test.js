import test from 'node:test';
import assert from 'node:assert/strict';
import { frameForRace } from '../../src/render/frame.js';

test('frameForRace builds a closed-gate frame', () => {
  const c = { id: 'x' };
  assert.deepEqual(frameForRace(1, () => c), { circuit: c, gate: { open: false } });
});

test('frameForRace returns null when the lookup throws or returns nothing', () => {
  assert.equal(frameForRace(5, () => { throw new Error('no circuit'); }), null);
  assert.equal(frameForRace(85, () => null), null);
});

test('frameForRace does not throw for any race with the real circuits', () => {
  for (const n of [1, 4, 5, 8, 85, 86]) assert.doesNotThrow(() => frameForRace(n));
});

import { frameFromRace, mapCar } from '../../src/render/frame.js';
import { createRace } from '../../src/race/race.js';
import { circuitForRace } from '../../src/circuits/index.js';

function setup() {
  const circuit = circuitForRace(1);
  const race = createRace({ raceNumber: 3, circuit, humans: [{ slot: 1, playerId: 'p2' }] });
  const cars = race.cars.map((rc, i) => ({
    id: rc.carId, x: 10 * i, y: 5, heading: 0.5 + i, state: 'running', controlLossTimer: 0,
  }));
  return { circuit, race, cars };
}

test('frameFromRace maps heading, kind, playerId and lap', () => {
  const { circuit, race, cars } = setup();
  race.cars[1].lap = 1;
  const f = frameFromRace({ circuit, race, cars, wrenchCounts: { p2: 4 }, elapsed: 7 });
  assert.equal(f.cars.length, 4);
  const h = f.cars.find((c) => c.isHuman);
  assert.equal(h.angle, 1.5);
  assert.equal(h.playerIndex, 1);
  assert.equal(h.lap, 2);
  assert.equal(h.wrenches, 4);
  assert.equal(h.state, 'normal');
  assert.equal(f.cars.filter((c) => c.isHuman).length, 1);
  assert.deepEqual(f.race, { number: 3, totalLaps: 3, elapsed: 7 });
  assert.equal(f.lap, 2);
});

test('frameFromRace maps states and does not mutate inputs', () => {
  const { circuit, race, cars } = setup();
  cars[0].controlLossTimer = 1;
  cars[2].state = 'destroyed';
  race.cars[3].finishPlace = 1;
  const before = JSON.stringify({ race, cars });
  const f = frameFromRace({ circuit, race, cars });
  assert.equal(f.cars[0].state, 'outOfControl');
  assert.equal(f.cars[2].state, 'destroyed');
  assert.equal(f.cars[3].state, 'finished');
  assert.equal(JSON.stringify({ race, cars }), before);
});

test('frameFromRace maps hazards and helicopters during recovery', () => {
  const { circuit, race, cars } = setup();
  cars[0].recovery = { phase: 'flyIn', t: 0.2, target: { x: 50, y: 60, angle: 2 } };
  const pose = () => ({ x: 1, y: 2 });
  const f = frameFromRace({ circuit, race, cars, helicopterPose: pose, hazards: [{ kind: 'oil', x: 1, y: 2, r: 9 }] });
  assert.deepEqual(f.hazards, [{ type: 'oil', x: 1, y: 2, radius: 9 }]);
  assert.deepEqual(f.helicopters, [{ x: 1, y: 2, carId: cars[0].id, phase: 'flyIn' }]);
  assert.equal(f.cars[0].hidden, true);
  const drop = mapCar({ ...cars[0], recovery: { phase: 'drop', t: 0, target: { x: 50, y: 60, angle: 2 } } }, race.cars[0], 1);
  assert.deepEqual([drop.x, drop.y, drop.angle, drop.state], [50, 60, 2, 'normal']);
});

test('frameFromRace falls back to race.wrenches and skips taken ones', () => {
  const { circuit, race, cars } = setup();
  race.wrenches = [{ x: 1, y: 2, taken: false }, { x: 3, y: 4, taken: true }];
  const f = frameFromRace({ circuit, race, cars });
  assert.deepEqual(f.wrenches, [{ x: 1, y: 2 }]);
  assert.equal(race.wrenches.length, 2);
});
