// Fills the race field with computer cars.
// Race Management calls createAiField({ raceNumber, activeHumans, line, rng }) once when a
// race is set up; activeHumans counts humans still in the game (0..3). It returns
// [{ id: 'ai-1', driver }, ...] with FIELD_SIZE - activeHumans entries. Placing the cars
// on the grid is up to Race Management.
import { createDriver } from './driver.js';
import { skillForRace } from './difficulty.js';

export const FIELD_SIZE = 4;
export const SPREAD_MIN = 0.95; // slowest car's share of the race's maxSpeedFactor
export const SPREAD_MAX = 1.0;

export function createAiField({ raceNumber, activeHumans, line, rng = Math.random } = {}) {
  if (!Number.isInteger(activeHumans) || activeHumans < 0 || activeHumans > FIELD_SIZE - 1) {
    throw new RangeError(`activeHumans must be an integer from 0 to ${FIELD_SIZE - 1}, got ${activeHumans}`);
  }
  const count = Math.max(0, FIELD_SIZE - activeHumans);
  const base = skillForRace(raceNumber);
  const field = [];
  for (let i = 0; i < count; i++) {
    const spread = count === 1 ? SPREAD_MAX : SPREAD_MIN + ((SPREAD_MAX - SPREAD_MIN) * i) / (count - 1);
    const skill = { ...base, maxSpeedFactor: Math.min(1, base.maxSpeedFactor * spread) };
    field.push({ id: `ai-${i + 1}`, driver: createDriver({ line, skill, rng }) });
  }
  return field;
}
