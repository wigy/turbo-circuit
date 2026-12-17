import { DEFAULT_STATS } from './constants.js';

export function createCar({ id, x = 0, y = 0, heading = 0, stats } = {}) {
  return {
    id,
    x,
    y,
    vx: 0,
    vy: 0,
    heading,
    speed: 0,
    stats: { ...DEFAULT_STATS, ...stats },
    state: 'running',
    controlLossTimer: 0,
    controlLossKind: null,
  };
}
