export const FINAL_RACE = 85;
export const MAX_PLAYERS = 3;
export const CIRCUIT_COUNT = 8;
export const SUPER_SPEEDWAY = 'super-speedway';

/** Circuit for a race number: index 0..7, or 'super-speedway' for race 85. */
export function circuitFor(n) {
  return n === FINAL_RACE ? SUPER_SPEEDWAY : (n - 1) % CIRCUIT_COUNT;
}
