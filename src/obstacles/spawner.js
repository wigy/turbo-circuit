// Spawn zones, as provided by Circuits and Track Data:
//   [{ type: 'oil' | 'tornado' | 'any', x, y, w, h }]
// Axis-aligned rectangles (screen pixels, x/y = top-left corner) of drivable
// track away from the start line and the shortcut gate. A zone of type 'any'
// accepts both obstacle types. Obstacle centres are placed inside the zone.
import { obstacleCounts } from './difficulty.js';
import { createObstacle, RADII } from './obstacle.js';

export const MARGIN = 6;
export const MAX_ATTEMPTS = 20;

export function spawnObstacles(raceNumber, spawnZones, rng, firstId = 1) {
  const counts = obstacleCounts(raceNumber);
  const zones = spawnZones || [];
  const placed = [];
  let id = firstId;
  for (const type of ['oil', 'tornado']) {
    const matching = zones.filter((z) => z.type === type || z.type === 'any');
    if (matching.length === 0) continue;
    for (let n = 0; n < counts[type]; n++) {
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        const z = matching[Math.floor(rng() * matching.length)];
        const x = z.x + rng() * z.w;
        const y = z.y + rng() * z.h;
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
