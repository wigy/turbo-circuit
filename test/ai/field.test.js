import test from 'node:test';
import assert from 'node:assert/strict';
import { createAiField, FIELD_SIZE } from '../../src/ai/field.js';
import { skillForRace } from '../../src/ai/difficulty.js';

const line = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }];
const make = (activeHumans, raceNumber = 10) => createAiField({ raceNumber, activeHumans, line, rng: () => 0.5 });

test('field is filled to 4 cars', () => {
  assert.equal(FIELD_SIZE, 4);
  for (const [humans, ai] of [[0, 4], [1, 3], [2, 2], [3, 1]]) assert.equal(make(humans).length, ai);
});

test('ids are unique and drivers exist', () => {
  const f = make(0);
  assert.equal(new Set(f.map((c) => c.id)).size, 4);
  assert.deepEqual(f.map((c) => c.id), ['ai-1', 'ai-2', 'ai-3', 'ai-4']);
  for (const c of f) assert.equal(typeof c.driver.update, 'function');
});

test('skill spread stays within 0.95..1.0 of the race value, capped at 1.0, and differs between cars', () => {
  for (const race of [1, 10, 40, 85]) {
    const base = skillForRace(race).maxSpeedFactor;
    const speeds = make(0, race).map((c) => c.driver.skill.maxSpeedFactor);
    for (const v of speeds) {
      assert.ok(v <= 1.0);
      assert.ok(v >= base * 0.95 - 1e-9 && v <= base + 1e-9);
    }
    assert.equal(new Set(speeds).size, 4);
  }
  const two = make(2).map((c) => c.driver.skill.maxSpeedFactor);
  assert.notEqual(two[0], two[1]);
});

test('a single car uses the race skill unchanged', () => {
  const [c] = make(3, 20);
  assert.deepEqual({ ...c.driver.skill }, { ...c.driver.skill, ...skillForRace(20) });
});

test('invalid activeHumans throws RangeError', () => {
  for (const bad of [-1, 4, 1.5, NaN, undefined]) assert.throws(() => make(bad), RangeError);
});
