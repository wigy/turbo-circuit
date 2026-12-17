import { pointInPolygon } from './spawner.js';

export const TORNADO_SPEED = 40; // px/s
export const HEADING_MIN = 1.5; // s
export const HEADING_MAX = 3; // s

function inZone(zones, x, y) {
  return zones.some((z) => (z.kinds?.includes('tornado') || z.kinds?.includes('any'))
    && Array.isArray(z.polygon) && z.polygon.length >= 3 && pointInPolygon(x, y, z.polygon));
}

// The centre and four points on the tornado's radius must lie in an allowed zone,
// so the body does not poke through the zone edge.
function allowed(zones, x, y, r = 0) {
  return inZone(zones, x, y) && (r <= 0
    || (inZone(zones, x + r, y) && inZone(zones, x - r, y) && inZone(zones, x, y + r) && inZone(zones, x, y - r)));
}

function newHeading(o, rng) {
  const a = rng() * Math.PI * 2;
  o.vx = Math.cos(a) * TORNADO_SPEED;
  o.vy = Math.sin(a) * TORNADO_SPEED;
  o.headingTimer = HEADING_MIN + rng() * (HEADING_MAX - HEADING_MIN);
}

// Wandering movement; oil puddles do not move.
export function updateTornado(obstacle, dt, zones, rng) {
  if (obstacle.type !== 'tornado') return obstacle;
  if (obstacle.headingTimer === undefined) newHeading(obstacle, rng);
  obstacle.headingTimer -= dt;
  if (obstacle.headingTimer <= 0) newHeading(obstacle, rng);

  const r = obstacle.radius ?? 0;
  const nx = obstacle.x + obstacle.vx * dt;
  const ny = obstacle.y + obstacle.vy * dt;
  if (allowed(zones, nx, ny, r)) {
    obstacle.x = nx;
    obstacle.y = ny;
    return obstacle;
  }
  // Reflect per axis where possible, and stay in place this step.
  const xOk = allowed(zones, nx, obstacle.y, r);
  const yOk = allowed(zones, obstacle.x, ny, r);
  if (xOk && !yOk) obstacle.vy = -obstacle.vy;
  else if (yOk && !xOk) obstacle.vx = -obstacle.vx;
  else {
    obstacle.vx = -obstacle.vx;
    obstacle.vy = -obstacle.vy;
  }
  return obstacle;
}
