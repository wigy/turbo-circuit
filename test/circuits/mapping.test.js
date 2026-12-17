import { test } from 'node:test';
import assert from 'node:assert/strict';
import { circuitForRace, getCircuitById, BONUS_RACE, CIRCUITS, SUPER_SPEEDWAY } from '../../src/circuits/index.js';

const circuits = Array.from({ length: 8 }, (_, i) => ({ id: `c${i + 1}` }));
const bonus = { id: 'bonus' };
const registry = { circuits, bonus };

test('races 1-8 map to circuits 1-8', () => {
  assert.equal(circuitForRace(1, registry), circuits[0]);
  assert.equal(circuitForRace(8, registry), circuits[7]);
});

test('cycle repeats after 8', () => {
  assert.equal(circuitForRace(9, registry), circuits[0]);
  assert.equal(circuitForRace(16, registry), circuits[7]);
  assert.equal(circuitForRace(84, registry), circuits[3]);
});

test('race 85 is the bonus and 86 resumes the cycle (race - 1) mod 8', () => {
  assert.equal(BONUS_RACE, 85);
  assert.equal(circuitForRace(85, registry), bonus);
  assert.equal(circuitForRace(86, registry), circuits[5]);
  assert.equal(circuitForRace(93, registry), circuits[4]);
});

test('invalid race numbers throw RangeError', () => {
  for (const n of [0, -1, 1.5, '3', NaN, undefined]) {
    assert.throws(() => circuitForRace(n, registry), RangeError);
  }
});

test('real registry maps races 1-8 to circuits 1-8', () => {
  assert.equal(CIRCUITS.length, 8);
  for (let race = 1; race <= 8; race++) assert.equal(circuitForRace(race), CIRCUITS[race - 1]);
  assert.deepEqual(CIRCUITS.map((c) => c.id), [
    'oval-warm-up', 'figure-eight', 'hairpin-hills', 'bridge-run',
    'chicane-alley', 'sand-trap', 'overpass', 'spiral-finale',
  ]);
  assert.equal(getCircuitById('figure-eight'), CIRCUITS[1]);
  assert.equal(getCircuitById('super-speedway'), SUPER_SPEEDWAY);
});

test('real registry: cycle, bonus and the races after it', () => {
  assert.equal(circuitForRace(9), CIRCUITS[0]);
  assert.equal(circuitForRace(16), CIRCUITS[7]);
  assert.equal(circuitForRace(84), CIRCUITS[3]);
  assert.equal(circuitForRace(85), SUPER_SPEEDWAY);
  assert.equal(circuitForRace(86), CIRCUITS[5]);
  assert.equal(circuitForRace(86).id, 'sand-trap');
  for (const n of [1, 8, 85, 500]) assert.ok(circuitForRace(n));
});

test('real registry: invalid race numbers throw RangeError', () => {
  for (const n of [0, -1, 1.5, '3', NaN, undefined]) assert.throws(() => circuitForRace(n), RangeError);
});

test('getCircuitById returns undefined when unknown', () => {
  assert.equal(getCircuitById('nope'), undefined);
});
