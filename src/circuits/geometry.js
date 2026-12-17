/**
 * Circuit geometry queries. Pure functions over a validated circuit and plain
 * {x, y} points; no DOM access. The lap tracker is the only stateful part.
 */

const EPS = 1e-9;

/** Ray-casting point-in-polygon test. */
export function pointInPolygon(p, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

/**
 * Intersection of segments p1-p2 and p3-p4.
 * Parallel (including collinear) segments are treated as not intersecting.
 * @returns {{x: number, y: number, t: number}|null} t is the position along p1-p2
 */
export function segmentIntersection(p1, p2, p3, p4) {
  const rx = p2.x - p1.x;
  const ry = p2.y - p1.y;
  const sx = p4.x - p3.x;
  const sy = p4.y - p3.y;
  const denom = rx * sy - ry * sx;
  if (Math.abs(denom) < EPS) return null;
  const qx = p3.x - p1.x;
  const qy = p3.y - p1.y;
  const t = (qx * sy - qy * sx) / denom;
  const u = (qx * ry - qy * rx) / denom;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { x: p1.x + t * rx, y: p1.y + t * ry, t };
}

/** Closest point on segment a-b to p, with its parameter t in [0, 1]. */
function closestOnSegment(p, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return { x: a.x + t * dx, y: a.y + t * dy, t };
}

export function distancePointSegment(p, a, b) {
  const c = closestOnSegment(p, a, b);
  return Math.hypot(p.x - c.x, p.y - c.y);
}

/** All wall segments, including the closing one of closed walls. */
function wallSegments(circuit) {
  const segs = [];
  circuit.walls.forEach((wall, wallIndex) => {
    const pts = wall.points;
    for (let i = 0; i + 1 < pts.length; i++) segs.push({ a: pts[i], b: pts[i + 1], wallIndex });
    if (wall.closed && pts.length > 2) segs.push({ a: pts[pts.length - 1], b: pts[0], wallIndex });
  });
  return segs;
}

/** Type of the last surface polygon containing p (later wins), else 'grass'. */
export function surfaceAt(circuit, p) {
  for (let i = circuit.surfaces.length - 1; i >= 0; i--) {
    if (pointInPolygon(p, circuit.surfaces[i].polygon)) return circuit.surfaces[i].type;
  }
  return 'grass';
}

/** Shortest distance from p to any wall segment (Infinity when there are none). */
export function distanceToWall(circuit, p) {
  let best = Infinity;
  for (const s of wallSegments(circuit)) best = Math.min(best, distancePointSegment(p, s.a, s.b));
  return best;
}

/**
 * First wall segment hit by the move from -> to (nearest to `from`).
 * @returns {{segment: {a: object, b: object}, wallIndex: number, point: {x: number, y: number}}|null}
 */
export function segmentHitsWall(circuit, from, to) {
  let best = null;
  for (const s of wallSegments(circuit)) {
    const hit = segmentIntersection(from, to, s.a, s.b);
    if (hit && (!best || hit.t < best.t)) best = { t: hit.t, s, hit };
  }
  if (!best) return null;
  return {
    segment: { a: best.s.a, b: best.s.b },
    wallIndex: best.s.wallIndex,
    point: { x: best.hit.x, y: best.hit.y },
  };
}

/**
 * onBridge: along a bridge's length and within width/2 of its centreline.
 * fallen: along a bridge's length, farther than width/2 but within `width` of the centreline
 * (the bounding band); farther points are ordinary track, neither on the bridge nor fallen.
 */
export function bridgeStatus(circuit, p) {
  let fallen = false;
  for (const bridge of circuit.bridges) {
    let bestDist = Infinity;
    const pts = bridge.points;
    for (let i = 0; i + 1 < pts.length; i++) {
      const c = closestOnSegment(p, pts[i], pts[i + 1]);
      // Past an end of the bridge itself: off the length. At interior joints the
      // clamped distance (to the vertex) is used so bends are covered.
      const unclamped = (p.x - pts[i].x) * (pts[i + 1].x - pts[i].x) + (p.y - pts[i].y) * (pts[i + 1].y - pts[i].y);
      const len2 = (pts[i + 1].x - pts[i].x) ** 2 + (pts[i + 1].y - pts[i].y) ** 2;
      if (unclamped < 0 && i === 0) continue;
      if (unclamped > len2 && i + 2 === pts.length) continue;
      bestDist = Math.min(bestDist, Math.hypot(p.x - c.x, p.y - c.y));
    }
    if (bestDist === Infinity) continue;
    if (bestDist <= bridge.width / 2) return { onBridge: true, fallen: false };
    // Bounding band: beyond width from the centreline the point is not on this bridge at all.
    if (bestDist <= bridge.width) fallen = true;
  }
  return { onBridge: false, fallen };
}

function crosses(from, to, seg) {
  return segmentIntersection(from, to, seg.a, seg.b) !== null;
}

/** True when the gate is closed and from -> to crosses the gate segment. */
export function gateBlocksSegment(circuit, from, to, gateOpen) {
  if (gateOpen) return false;
  return crosses(from, to, circuit.gate);
}

/**
 * Stateful lap tracker. update() returns an array of events:
 * {checkpoint: index} and {lap: true}.
 */
export function createLapTracker(circuit) {
  const tracker = {
    lapsCompleted: 0,
    nextCheckpoint: 0,
    // gateOpen is accepted for a uniform call signature; gate timing is not part of lap counting.
    update(prevPos, newPos, gateOpen) { // eslint-disable-line no-unused-vars
      const events = [];
      const k = tracker.nextCheckpoint;
      if (k < circuit.checkpoints.length && crosses(prevPos, newPos, circuit.checkpoints[k])) {
        events.push({ checkpoint: k });
        tracker.nextCheckpoint = k + 1;
      }
      const sl = circuit.startLine;
      if (crosses(prevPos, newPos, sl)) {
        const dot = (newPos.x - prevPos.x) * Math.cos(sl.direction) + (newPos.y - prevPos.y) * Math.sin(sl.direction);
        if (dot > 0 && tracker.nextCheckpoint >= circuit.checkpoints.length) {
          tracker.lapsCompleted += 1;
          tracker.nextCheckpoint = 0;
          events.push({ lap: true });
        }
      }
      return events;
    },
  };
  return tracker;
}

/** Nearest racing line point and the distance to it. */
export function racingLineProgress(circuit, p) {
  let index = 0;
  let distance = Infinity;
  circuit.racingLine.forEach((q, i) => {
    const d = Math.hypot(p.x - q.x, p.y - q.y);
    if (d < distance) {
      distance = d;
      index = i;
    }
  });
  return { index, distance };
}

/** Uniform-ish random point inside a random obstacle zone (rejection sampling in its bounding box). */
export function randomPointInZone(circuit, rng = Math.random) {
  const zones = circuit.obstacleZones;
  const zone = zones[Math.min(zones.length - 1, Math.floor(rng() * zones.length))];
  const xs = zone.polygon.map((q) => q.x);
  const ys = zone.polygon.map((q) => q.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  for (let i = 0; i < 1000; i++) {
    const p = { x: minX + rng() * (maxX - minX), y: minY + rng() * (maxY - minY) };
    if (pointInPolygon(p, zone.polygon)) return p;
  }
  throw new Error('randomPointInZone: could not sample a point inside the zone');
}

/** A random entry of circuit.wrenchSpawns. */
export function randomWrenchSpawn(circuit, rng = Math.random) {
  const list = circuit.wrenchSpawns;
  return list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
}
