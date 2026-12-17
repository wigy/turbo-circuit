// Game-level state that outlives a single race. Pure data, no DOM.
import { createUpgradeState, resetUpgrades } from '../../js/upgrades.js';

// The upgrade state is indexed by grid slot (0..2), so it always holds 3
// players even when humans occupy non-contiguous slots.
export const PLAYER_SLOTS = 3;

/** Created at game start. Pass `session.upgrades` to updateRace every tick. */
export function createSession() {
  return { upgrades: createUpgradeState(PLAYER_SLOTS) };
}

/** Called at game over: wrenches and upgrade levels go back to 0. */
export function resetSession(session) {
  resetUpgrades(session.upgrades);
  return session;
}
