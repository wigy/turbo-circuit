/** Circuit registry and race-number mapping. */
import circuit1 from './data/circuit1.js';
import circuit2 from './data/circuit2.js';
import circuit3 from './data/circuit3.js';
import circuit4 from './data/circuit4.js';
import circuit5 from './data/circuit5.js';
import circuit6 from './data/circuit6.js';
import circuit7 from './data/circuit7.js';
import circuit8 from './data/circuit8.js';
import superSpeedway from './data/superSpeedway.js';

/** @type {import('./schema.js').Circuit[]} the eight regular circuits, in race order */
export const CIRCUITS = [circuit1, circuit2, circuit3, circuit4, circuit5, circuit6, circuit7, circuit8];

/** @type {import('./schema.js').Circuit} bonus circuit, played at race 85 only */
export const SUPER_SPEEDWAY = superSpeedway;

export const BONUS_RACE = 85;
const CYCLE = 8;

/**
 * @param {number} raceNumber integer >= 1
 * @param {{circuits: object[], bonus: object}} [registry]
 */
export function circuitForRace(raceNumber, registry = { circuits: CIRCUITS, bonus: SUPER_SPEEDWAY }) {
  if (!Number.isInteger(raceNumber) || raceNumber < 1) {
    throw new RangeError(`raceNumber must be an integer >= 1, got ${String(raceNumber)}`);
  }
  const { circuits, bonus } = registry;
  if (raceNumber === BONUS_RACE) {
    return bonus;
  }
  // The bonus race does not shift the cycle: races after 85 keep (race - 1) mod 8.
  return circuits[(raceNumber - 1) % CYCLE];
}

/** @returns {object|undefined} */
export function getCircuitById(id) {
  if (SUPER_SPEEDWAY.id === id) return SUPER_SPEEDWAY;
  return CIRCUITS.find((c) => c.id === id);
}

export {
  surfaceAt,
  distanceToWall,
  segmentHitsWall,
  bridgeStatus,
  createLapTracker,
  gateBlocksSegment,
  racingLineProgress,
  randomPointInZone,
  randomWrenchSpawn,
} from './geometry.js';
