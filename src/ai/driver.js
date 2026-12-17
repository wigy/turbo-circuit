import { wrapAngle, clamp, dist } from './math.js';

export const DEFAULT_SKILL = Object.freeze({
  maxSpeedFactor: 0.9,
  steerNoise: 0,
  lookAheadScale: 1,
});

export const MAX_SPEED = 240; // px/s, base top speed; skill.maxSpeedFactor and line `speed` (0..1) scale it
export const MAX_STEER_ANGLE = Math.PI / 4;
export const ARRIVE_RADIUS = 30;
const LOOK_AHEAD_SPEED = 100; // px/s per extra waypoint of look-ahead
const BRAKE_BAND = 0.25; // fraction of desiredSpeed over which throttle drops 1 -> 0
const CORNER_SLOWDOWN = 0.7; // max fraction of speed removed at |angleError| >= pi/2

/**
 * Steering sign: positive = right (clockwise on screen, y down), matching
 * heading increasing with the bearing angle atan2(dy, dx).
 */
export function createDriver({
  line,
  skill = DEFAULT_SKILL,
  rng = Math.random,
  arriveRadius = ARRIVE_RADIUS,
  maxSteerAngle = MAX_STEER_ANGLE,
} = {}) {
  if (!Array.isArray(line) || line.length < 2) {
    throw new Error('createDriver needs a line with at least 2 waypoints');
  }
  const n = line.length;
  const sk = { ...DEFAULT_SKILL, ...skill };
  let nextIndex = 0;

  function update(car, dt) {
    // Advance (never backwards); bounded to one loop per frame.
    // Also skips a waypoint the car has already passed if the one after it is reached.
    for (
      let i = 0;
      i < n &&
      (dist(car, line[nextIndex]) < arriveRadius || dist(car, line[(nextIndex + 1) % n]) < arriveRadius);
      i++
    ) {
      nextIndex = (nextIndex + 1) % n;
    }

    const speed = Math.max(0, car.speed);
    const lookAhead = Math.max(
      1,
      Math.round(1 + (speed / LOOK_AHEAD_SPEED) * sk.lookAheadScale) - 1,
    );
    const target = line[(nextIndex + lookAhead) % n];
    const bearing = Math.atan2(target.y - car.y, target.x - car.x);
    const angleError = wrapAngle(bearing - car.heading);

    let steer = angleError / maxSteerAngle;
    if (sk.steerNoise) steer += (rng() * 2 - 1) * sk.steerNoise;
    steer = clamp(steer, -1, 1);

    let desired = sk.maxSpeedFactor * MAX_SPEED;
    for (let i = 0; i <= lookAhead; i++) {
      const w = line[(nextIndex + i) % n];
      // targetSpeed: px/s; speed: schema fraction (0..1) of base top speed.
      const ts = w.targetSpeed !== undefined ? w.targetSpeed : w.speed !== undefined ? w.speed * MAX_SPEED : undefined;
      if (ts !== undefined) desired = Math.min(desired, ts);
    }
    desired *= 1 - CORNER_SLOWDOWN * Math.min(1, Math.abs(angleError) / (Math.PI / 2));

    let throttle = 1;
    if (speed >= desired) {
      throttle = clamp(1 - (speed - desired) / (BRAKE_BAND * Math.max(desired, 1)), 0, 1);
    }
    return { steer, throttle };
  }

  function reset() {
    nextIndex = 0;
  }

  return {
    update,
    reset,
    get nextIndex() {
      return nextIndex;
    },
  };
}
