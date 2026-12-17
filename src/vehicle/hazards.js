import {
  CAR_RADIUS, CONTROL_LOSS_SECONDS, TORNADO_SPEED_KEEP,
} from './constants.js';

const EPS = 1e-9;

export function isControllable(car) {
  return !(car.controlLossTimer > EPS);
}

// Returns a controlLost event when a new loss starts, otherwise null.
export function applyObstacles(car, obstacles = []) {
  if (car.state === 'destroyed') return null;
  let event = null;
  for (const ob of obstacles) {
    const reach = ob.radius + CAR_RADIUS;
    const dx = car.x - ob.x;
    const dy = car.y - ob.y;
    if (dx * dx + dy * dy > reach * reach) continue; // boundary counts as contact
    const duration = CONTROL_LOSS_SECONDS[ob.kind];
    if (duration === undefined) continue;
    if (isControllable(car)) {
      if (ob.kind === 'tornado') {
        car.speed *= TORNADO_SPEED_KEEP;
        car.vx *= TORNADO_SPEED_KEEP;
        car.vy *= TORNADO_SPEED_KEEP;
      }
      event = { type: 'controlLost', carId: car.id, kind: ob.kind };
      car.controlLossTimer = duration;
    } else {
      car.controlLossTimer = Math.max(car.controlLossTimer, duration);
    }
    car.controlLossKind = ob.kind;
  }
  return event;
}
