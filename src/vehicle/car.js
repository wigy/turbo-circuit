import { DEFAULT_STATS } from './constants.js';
import { applyUpgrades } from '../../js/upgrades.js';

export function createCar({ id, x = 0, y = 0, heading = 0, stats, levels } = {}) {
  return {
    id,
    x,
    y,
    vx: 0,
    vy: 0,
    heading,
    speed: 0,
    stats: applyUpgrades({ ...DEFAULT_STATS, ...stats }, levels || {}),
    state: 'running',
    controlLossTimer: 0,
    controlLossKind: null,
  };
}
