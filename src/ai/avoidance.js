export const BLOCKED_THROTTLE = 0.3;
const CLEARANCE_MARGIN = 4; // px of extra room beyond radius + carRadius
const MIN_AIM_DISTANCE = 20;
const SQUEEZE_GAP = 60; // px of forward distance within which left/right obstacles block each other

/**
 * Lateral offset to add to the target so the car clears the given obstacles.
 * Only obstacles ahead within lookAheadDistance and close enough to the path
 * car -> target matter. Returns { x, y, blocked, throttleLimit }; the offset is
 * zero when nothing is in the way. If obstacles squeeze the path from both
 * sides, blocked is true and throttleLimit is below 1 (the car lifts).
 */
export function avoidanceOffset(car, target, obstacles, { carRadius = 12, lookAheadDistance = 150 } = {}) {
  const none = { x: 0, y: 0, blocked: false, throttleLimit: 1 };
  const dx = target.x - car.x;
  const dy = target.y - car.y;
  const len = Math.hypot(dx, dy);
  if (!obstacles || obstacles.length === 0 || len < 1e-6) return none;
  const fx = dx / len;
  const fy = dy / len;
  // Right-hand normal (y down, positive steer = right).
  const rx = -fy;
  const ry = fx;

  let pushRight = 0; // obstacle sits left of path, needs the car to move right
  let pushLeft = 0;
  let aheadL = Infinity; // forward distance of the nearest obstacle on each side
  let aheadR = Infinity;
  let nearest = Infinity; // forward distance of the closest obstacle that matters
  for (const o of obstacles) {
    const ox = o.x - car.x;
    const oy = o.y - car.y;
    const ahead = ox * fx + oy * fy;
    const lateral = ox * rx + oy * ry; // > 0: obstacle on the right
    const clearance = o.radius + carRadius + CLEARANCE_MARGIN;
    if (ahead < -o.radius || ahead - o.radius > lookAheadDistance) continue;
    if (Math.abs(lateral) >= clearance) continue;
    const need = clearance; // full clearance keeps the dodge side stable as the car moves over
    if (lateral > 0) { pushLeft = Math.max(pushLeft, need); aheadR = Math.min(aheadR, ahead); }
    else { pushRight = Math.max(pushRight, need); aheadL = Math.min(aheadL, ahead); }
    nearest = Math.min(nearest, Math.max(ahead, MIN_AIM_DISTANCE));
  }
  // Only a squeeze if both sides are at a similar forward distance; a slalom is dodged one at a time.
  if (pushLeft > 0 && pushRight > 0 && Math.abs(aheadL - aheadR) < SQUEEZE_GAP) return { x: 0, y: 0, blocked: true, throttleLimit: BLOCKED_THROTTLE };
  if (pushLeft > 0 && pushRight > 0) {
    // Slalom: dodge the nearer obstacle first, ignore the farther side for now.
    if (aheadL < aheadR) pushLeft = 0; else pushRight = 0;
  }
  const signed = pushRight - pushLeft; // positive = move right
  if (signed === 0) return none;
  // Aim at a point level with the nearest obstacle, shifted sideways by the clearance.
  const aim = Math.min(nearest, len);
  const ox = fx * aim + rx * signed - dx;
  const oy = fy * aim + ry * signed - dy;
  return { x: ox, y: oy, blocked: false, throttleLimit: 1 };
}
