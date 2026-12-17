import {
  BASE_ACCEL, BASE_MAX, BASE_TURN, DRAG, GRIP, TURN_RAMP_SPEED, TOP_SPEED_TURN_LOSS,
} from './constants.js';

function turnScale(speed) {
  const ramp = Math.min(1, speed / TURN_RAMP_SPEED);
  const high = 1 - TOP_SPEED_TURN_LOSS * Math.min(1, speed / BASE_MAX);
  return ramp * high;
}

// Disables steering and throttle input for `duration` seconds; a longer
// remaining loss is never shortened.
export function loseControl(car, { duration, source = null }) {
  if (duration > (car.controlLossTimer || 0)) {
    car.controlLossTimer = duration;
    car.controlLossKind = source;
  }
  return car;
}

export function stepCar(car, input, dt) {
  const lost = car.controlLossTimer > 0;
  const steer = lost ? 0 : Math.max(-1, Math.min(1, input.steer || 0));
  const throttle = lost ? 0 : Math.max(0, Math.min(1, input.throttle || 0));
  if (lost) {
    car.controlLossTimer = Math.max(0, car.controlLossTimer - dt);
    if (car.controlLossTimer === 0) car.controlLossKind = null;
  }
  const { acceleration, topSpeed, traction } = car.stats;

  let speed = car.speed + throttle * BASE_ACCEL * acceleration * dt;
  speed -= DRAG * dt;
  car.speed = Math.max(0, Math.min(BASE_MAX * topSpeed, speed));

  car.heading += steer * BASE_TURN * turnScale(car.speed) * dt;

  const k = 1 - Math.exp(-GRIP * traction * dt);
  car.vx += (Math.cos(car.heading) * car.speed - car.vx) * k;
  car.vy += (Math.sin(car.heading) * car.speed - car.vy) * k;

  car.x += car.vx * dt;
  car.y += car.vy * dt;
  return car;
}

export function applyStats(car, partialStats) {
  car.stats = { ...car.stats, ...partialStats };
  return car;
}
