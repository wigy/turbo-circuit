export const RADII = { oil: 18, tornado: 14 };

export function createObstacle(id, type, x, y) {
  if (!(type in RADII)) throw new RangeError(`Unknown obstacle type: ${type}`);
  return { id, type, x, y, radius: RADII[type], vx: 0, vy: 0 };
}
