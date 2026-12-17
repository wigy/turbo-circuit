import {
  BASE_ACCEL, BASE_MAX, BASE_TURN, DRAG, GRIP, TURN_RAMP_SPEED, TOP_SPEED_TURN_LOSS,
  OIL_TRACTION_FACTOR, TORNADO_SPIN, TORNADO_SPEED_KEEP,
} from './constants.js';

function turnScale(speed) {
  const ramp = Math.min(1, speed / TURN_RAMP_SPEED);
  const high = 1 - TOP_SPEED_TURN_LOSS * Math.min(1, speed / BASE_MAX);
  return ramp * high;
}

// Disables steering and throttle input for `duration` seconds; a longer
// remaining loss is never shortened.
// A new loss from a tornado also takes 40% of the car's speed, as in hazards.js.
export function loseControl(car, { duration, source = null }) {
  if (source === 'tornado' && !(car.controlLossTimer > 1e-9)) {
    car.speed *= TORNADO_SPEED_KEEP;
    car.vx *= TORNADO_SPEED_KEEP;
    car.vy *= TORNADO_SPEED_KEEP;
  }
  if (duration > (car.controlLossTimer || 0)) {
    car.controlLossTimer = duration;
    car.controlLossKind = source;
  }
  return car;
}

export function stepCar(car, input, dt) {
  const lost = car.controlLossTimer > 1e-9;
  if (lost) input = { steer: 0, throttle: 0 };
  const steer = Math.max(-1, Math.min(1, input.steer || 0));
  const throttle = Math.max(0, Math.min(1, input.throttle || 0));
  const { acceleration, topSpeed, traction } = car.stats;

  let speed = car.speed + throttle * BASE_ACCEL * acceleration * dt;
  speed -= DRAG * dt;
  car.speed = Math.max(0, Math.min(BASE_MAX * topSpeed, speed));

  car.heading += steer * BASE_TURN * turnScale(car.speed) * dt;
  if (lost && car.controlLossKind === 'tornado') car.heading += TORNADO_SPIN * dt;

  const tractionNow = lost && car.controlLossKind === 'oil' ? traction * OIL_TRACTION_FACTOR : traction;
  const k = 1 - Math.exp(-GRIP * tractionNow * dt);
  car.vx += (Math.cos(car.heading) * car.speed - car.vx) * k;
  car.vy += (Math.sin(car.heading) * car.speed - car.vy) * k;

  car.x += car.vx * dt;
  car.y += car.vy * dt;

  if (lost) {
    car.controlLossTimer = Math.max(0, car.controlLossTimer - dt);
    if (car.controlLossTimer <= 1e-9) {
      car.controlLossTimer = 0;
      car.controlLossKind = null;
    }
  }
  return car;
}

export function applyStats(car, partialStats) {
  car.stats = { ...car.stats, ...partialStats };
  return car;
}
