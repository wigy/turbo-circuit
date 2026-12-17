/** Circuit registry and race-number mapping. Circuits 5-8 and the bonus are added by later specs. */
import circuit1 from './data/circuit1.js';
import circuit2 from './data/circuit2.js';
import circuit3 from './data/circuit3.js';
import circuit4 from './data/circuit4.js';

/** @type {import('./schema.js').Circuit[]} the regular circuits defined so far, in race order */
export const CIRCUITS = [circuit1, circuit2, circuit3, circuit4];

/** @type {import('./schema.js').Circuit|null} bonus circuit */
export const SUPER_SPEEDWAY = null;

export const BONUS_RACE = 85;
const CYCLE = 8;

/**
 * @param {number} raceNumber integer >= 1
 * @param {{circuits: object[], bonus: object|null}} [registry]
 */
export function circuitForRace(raceNumber, registry = { circuits: CIRCUITS, bonus: SUPER_SPEEDWAY }) {
  if (!Number.isInteger(raceNumber) || raceNumber < 1) {
    throw new RangeError(`raceNumber must be an integer >= 1, got ${String(raceNumber)}`);
  }
  const { circuits, bonus } = registry;
  if (raceNumber === BONUS_RACE) {
    if (!bonus) throw new Error('Super Speedway is not defined yet');
    return bonus;
  }
  // The cycle restarts after the bonus race, so race 86 plays circuit 1.
  const offset = raceNumber > BONUS_RACE ? raceNumber - BONUS_RACE - 1 : raceNumber - 1;
  const index = offset % CYCLE;
  if (index >= circuits.length) {
    throw new Error(`Circuit ${index + 1} (needed for race ${raceNumber}) is not defined yet`);
  }
  return circuits[index];
}

/** @returns {object|undefined} */
export function getCircuitById(id) {
  if (SUPER_SPEEDWAY && SUPER_SPEEDWAY.id === id) return SUPER_SPEEDWAY;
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
