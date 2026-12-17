import { loseControl } from '../vehicle/index.js';

// Adapts the vehicle module to the `physics.loseControl(carId, { duration, source })`
// contract used by ObstacleManager. `getCars` returns the current car objects.
export function createPhysicsAdapter(getCars) {
  return {
    loseControl(carId, opts) {
      const car = getCars().find((c) => c.id === carId);
      if (car) loseControl(car, opts);
    },
  };
}
