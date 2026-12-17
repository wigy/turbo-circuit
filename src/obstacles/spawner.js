// Spawn zones use the circuit schema (src/circuits/schema.js), so
// `circuit.obstacleZones` can be passed in directly:
//   [{ polygon: [{x, y}, ...], kinds: ['oil' | 'tornado', ...] }]
// A zone is a simple polygon (at least 3 points, screen units) of drivable
// track away from the start line and the shortcut gate. An obstacle of a given
// type may only be placed in zones whose `kinds` include that type. Obstacle
// centres are placed inside the polygon.
import { obstacleCounts } from './difficulty.js';
import { createObstacle, RADII } from './obstacle.js';

export const MARGIN = 6;
export const MAX_ATTEMPTS = 20;

export function pointInPolygon(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

// Random point inside the polygon by rejection sampling its bounding box;
// null if none is found within a bounded number of tries.
function randomPointIn(zone, rng) {
  const poly = zone.polygon;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of poly) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    const x = minX + rng() * (maxX - minX);
    const y = minY + rng() * (maxY - minY);
    if (pointInPolygon(x, y, poly)) return { x, y };
  }
  return null;
}

export function spawnObstacles(raceNumber, spawnZones, rng, firstId = 1) {
  const counts = obstacleCounts(raceNumber);
  const zones = spawnZones || [];
  const placed = [];
  let id = firstId;
  for (const type of ['oil', 'tornado']) {
    const matching = zones.filter((z) => Array.isArray(z.polygon) && z.polygon.length >= 3 && z.kinds?.includes(type));
    if (matching.length === 0) continue;
    for (let n = 0; n < counts[type]; n++) {
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        const z = matching[Math.floor(rng() * matching.length)];
        const pt = randomPointIn(z, rng);
        if (!pt) continue;
        const { x, y } = pt;
        const ok = placed.every((o) => Math.hypot(o.x - x, o.y - y) >= o.radius + RADII[type] + MARGIN);
        if (ok) {
          placed.push(createObstacle(id++, type, x, y));
          break;
        }
      }
    }
  }
  return placed;
}
