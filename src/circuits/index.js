/** Circuit registry and race-number mapping. Circuit data is added by later specs. */

/** @type {import('./schema.js').Circuit[]} the eight regular circuits */
export const CIRCUITS = [];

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
  if (circuits.length !== CYCLE) {
    throw new Error(`Circuit registry not populated: expected ${CYCLE} circuits, found ${circuits.length}`);
  }
  // The cycle restarts after the bonus race, so race 86 plays circuit 1.
  const offset = raceNumber > BONUS_RACE ? raceNumber - BONUS_RACE - 1 : raceNumber - 1;
  return circuits[offset % CYCLE];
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
