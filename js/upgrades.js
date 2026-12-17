// Per-player wrenches and upgrade levels. No DOM/canvas dependency.
export const WRENCH_COST = 3;
export const MAX_LEVEL = 5;
export const KINDS = ['traction', 'acceleration', 'topSpeed'];
export const BONUS_PER_LEVEL = 0.10;

function newPlayer() {
  return { wrenches: 0, levels: { traction: 0, acceleration: 0, topSpeed: 0 } };
}

export function createUpgradeState(playerCount) {
  return { players: Array.from({ length: playerCount }, newPlayer) };
}

export function addWrench(state, playerIndex, n = 1) {
  state.players[playerIndex].wrenches += n;
}

export function canBuy(state, playerIndex, kind) {
  if (!KINDS.includes(kind)) throw new Error(`Unknown upgrade kind: ${kind}`);
  const p = state.players[playerIndex];
  return p.wrenches >= WRENCH_COST && p.levels[kind] < MAX_LEVEL;
}

export function buy(state, playerIndex, kind) {
  if (!canBuy(state, playerIndex, kind)) return false;
  const p = state.players[playerIndex];
  p.wrenches -= WRENCH_COST;
  p.levels[kind] += 1;
  return true;
}

export function applyUpgrades(baseStats, levels) {
  const out = { ...baseStats };
  for (const k of KINDS) {
    out[k] = baseStats[k] * (1 + BONUS_PER_LEVEL * (levels[k] || 0));
  }
  return out;
}

export function resetUpgrades(state) {
  for (const p of state.players) {
    p.wrenches = 0;
    for (const k of KINDS) p.levels[k] = 0;
  }
  return state;
}
