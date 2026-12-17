import { wrapAngle, clamp, dist } from './math.js';
import { avoidanceOffset } from './avoidance.js';

export const DEFAULT_SKILL = Object.freeze({
  maxSpeedFactor: 0.9,
  steerNoise: 0,
  lookAheadScale: 1,
  avoidChance: 0,
  gateChance: 0,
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
  carRadius = 12,
  lookAheadDistance = 150,
  gateDecisionDistance = 200,
} = {}) {
  if (!Array.isArray(line) || line.length < 2) {
    throw new Error('createDriver needs a line with at least 2 waypoints');
  }
  const n = line.length;
  const sk = { ...DEFAULT_SKILL, ...skill };
  let nextIndex = 0;

  // Obstacle rolls (world contract: obstacles need a stable `id`, or stable object identity across frames): obstacle (or its id) -> dodge (boolean), decided once.
  const rolls = new Map();
  // Gate: decision is null (undecided) | 'take' | 'skip'; committed once inside the shortcut.
  let gateDecision = null;
  let committed = false;
  let shortcutIndex = 0;

  function rejoin(car) {
    // Nearest main-line waypoint ahead of the car (positive dot with heading).
    const hx = Math.cos(car.heading);
    const hy = Math.sin(car.heading);
    let best = -1;
    let bestD = Infinity;
    let nearest = 0;
    let nearestD = Infinity;
    for (let i = 0; i < n; i++) {
      const d = dist(car, line[i]);
      if (d < nearestD) { nearestD = d; nearest = i; }
      if ((line[i].x - car.x) * hx + (line[i].y - car.y) * hy > 0 && d < bestD) { bestD = d; best = i; }
    }
    nextIndex = best >= 0 ? best : nearest;
  }

  function updateGate(car, gate) {
    const usable = gate && Array.isArray(gate.line) && gate.line.length > 0 && gate.entry;
    if (!usable) {
      gateDecision = null;
      committed = false;
      return null;
    }
    if (committed) {
      while (shortcutIndex < gate.line.length && dist(car, gate.line[shortcutIndex]) < arriveRadius) shortcutIndex++;
      if (shortcutIndex >= gate.line.length) {
        committed = false;
        gateDecision = 'skip'; // stays until the car leaves the entry zone
        rejoin(car);
        return null;
      }
      return gate.line[shortcutIndex];
    }
    const dEntry = dist(car, gate.entry);
    if (dEntry >= gateDecisionDistance) {
      gateDecision = null; // approach over
      return null;
    }
    if (gateDecision === 'take' && !gate.open) gateDecision = null; // gate closed before entry: cancelled
    const entryAhead = (gate.entry.x - car.x) * Math.cos(car.heading) + (gate.entry.y - car.y) * Math.sin(car.heading) > 0;
    if (!entryAhead && !(gateDecision === 'take' && dEntry < arriveRadius)) {
      // Entry already passed: not an approach. No roll until the car leaves the zone.
      gateDecision = 'skip';
      return null;
    }
    if (gateDecision === null && gate.open) gateDecision = rng() < sk.gateChance ? 'take' : 'skip';
    if (gateDecision !== 'take') return null;
    if (dEntry < arriveRadius) {
      committed = true;
      shortcutIndex = 0;
      return gate.line[0];
    }
    return gate.entry;
  }

  function update(car, dt, world = {}) {
    const gateTarget = updateGate(car, world && world.gate);
    const inShortcut = committed;

    // Advance (never backwards); bounded to one loop per frame.
    // Also skips a waypoint the car has already passed if the one after it is reached.
    for (
      let i = 0;
      !inShortcut && i < n &&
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
    let target = gateTarget || line[(nextIndex + lookAhead) % n];

    const obstacles = (world && world.obstacles) || [];
    const seen = new Set();
    const dodge = [];
    for (const o of obstacles) {
      const key = o.id !== undefined ? o.id : o;
      seen.add(key);
      if (!rolls.has(key) && dist(car, o) - o.radius <= lookAheadDistance) {
        rolls.set(key, rng() < sk.avoidChance);
      }
      if (rolls.get(key)) dodge.push(o);
    }
    for (const key of rolls.keys()) if (!seen.has(key)) rolls.delete(key);
    const avoid = avoidanceOffset(car, target, dodge, { carRadius, lookAheadDistance });
    target = { x: target.x + avoid.x, y: target.y + avoid.y };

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
    throttle = Math.min(throttle, avoid.throttleLimit);
    return { steer, throttle };
  }

  function reset() {
    nextIndex = 0;
    rolls.clear();
    gateDecision = null;
    committed = false;
    shortcutIndex = 0;
  }

  return {
    update,
    reset,
    skill: Object.freeze({ ...sk }),
    get nextIndex() {
      return nextIndex;
    },
  };
}
