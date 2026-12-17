import { test } from 'node:test';
import assert from 'node:assert/strict';
import { circuitForRace, getCircuitById, BONUS_RACE } from '../../src/circuits/index.js';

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

test('unpopulated registry throws a clear error', () => {
  assert.throws(() => circuitForRace(1), /not populated/);
  assert.throws(() => circuitForRace(85), /Super Speedway/);
});

test('getCircuitById returns undefined when unknown', () => {
  assert.equal(getCircuitById('nope'), undefined);
});
