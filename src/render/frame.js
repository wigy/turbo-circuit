import { circuitForRace } from '../circuits/index.js';

/**
 * Static frame for a race number (gate closed), or null when that race's circuit
 * is not available, so callers can skip drawing instead of throwing.
 */
export function frameForRace(race, lookup = circuitForRace) {
  try {
    const circuit = lookup(race);
    return circuit ? { circuit, gate: { open: false } } : null;
  } catch {
    return null;
  }
}
