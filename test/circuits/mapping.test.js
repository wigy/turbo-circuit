import { test } from 'node:test';
import assert from 'node:assert/strict';
import { circuitForRace, getCircuitById, BONUS_RACE, CIRCUITS } from '../../src/circuits/index.js';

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

test('race 85 is the bonus and 86 resumes the cycle', () => {
  assert.equal(BONUS_RACE, 85);
  assert.equal(circuitForRace(85, registry), bonus);
  assert.equal(circuitForRace(86, registry), circuits[0]);
  assert.equal(circuitForRace(94, registry), circuits[0]);
});

test('invalid race numbers throw RangeError', () => {
  for (const n of [0, -1, 1.5, '3', NaN, undefined]) {
    assert.throws(() => circuitForRace(n, registry), RangeError);
  }
});

test('an empty registry throws a clear error', () => {
  assert.throws(() => circuitForRace(1, { circuits: [], bonus: null }), /not defined/);
});

test('real registry maps races 1-4 to circuits 1-4', () => {
  assert.equal(CIRCUITS.length, 4);
  for (let race = 1; race <= 4; race++) assert.equal(circuitForRace(race), CIRCUITS[race - 1]);
  assert.deepEqual(CIRCUITS.map((c) => c.id), ['oval-warm-up', 'figure-eight', 'hairpin-hills', 'bridge-run']);
  assert.equal(getCircuitById('figure-eight'), CIRCUITS[1]);
});

test('races whose circuit is not defined yet throw while only 4 exist', () => {
  assert.throws(() => circuitForRace(5), /Circuit 5 .*not defined/);
  assert.throws(() => circuitForRace(8), /not defined/);
  assert.throws(() => circuitForRace(9 + 4), /not defined/);
  assert.equal(circuitForRace(9), CIRCUITS[0]);
  assert.throws(() => circuitForRace(85), /Super Speedway is not defined/);
});

test('getCircuitById returns undefined when unknown', () => {
  assert.equal(getCircuitById('nope'), undefined);
});
