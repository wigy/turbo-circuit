import { loseControl } from '../vehicle/index.js';

// Adapts the vehicle module to the `physics.loseControl(carId, { duration, source })`
// contract used by ObstacleManager; returns a controlLost event for a new loss. `getCars` returns the current car objects.
export function createPhysicsAdapter(getCars) {
  return {
    loseControl(carId, opts) {
      const car = getCars().find((c) => c.id === carId);
      if (!car) return null;
      const wasControllable = !(car.controlLossTimer > 1e-9);
      loseControl(car, opts);
      // Same event shape as vehicle/hazards.js applyObstacles: only a new loss is announced.
      return wasControllable ? { type: 'controlLost', carId: carId, kind: opts.source } : null;
    },
  };
}
