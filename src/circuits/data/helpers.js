/**
 * Helpers for authoring circuit data from a centreline and a width, so the
 * circuit files stay short and consistent. Pure functions, no DOM access.
 *
 * Conventions: y points down, "right" of the direction of travel is
 * (-dy, dx), so a positive lateral offset is on the driver's right.
 */
import {
  bridgeStatus,
  distancePointSegment,
  pointInPolygon,
  segmentIntersection,
  surfaceAt,
} from '../geometry.js';

export const FIELD = { width: 1280, height: 720 };
export const TRACK_WIDTH = 64;

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const round1 = (n) => Math.round(n * 10) / 10;
const pt = (p) => ({ x: round1(p.x), y: round1(p.y) });

/** Points on a circle arc from angle a0 to a1 (radians, inclusive; a1 < a0 turns anticlockwise on screen). */
export function arc(cx, cy, r, a0, a1, step = Math.PI / 60) {
  const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / step));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
  });
}

/**
 * Closed polygon path with every corner rounded by a tangent arc.
 * Works for self-crossing polygons too. Turns must be below 180 degrees.
 * @param {{x:number,y:number}[]} corners
 * @param {number|number[]} radii one radius for all corners, or one per corner
 */
export function roundedPolygon(corners, radii) {
  const n = corners.length;
  const out = [];
  corners.forEach((v, i) => {
    const r = Array.isArray(radii) ? radii[i] : radii;
    const prev = corners[(i + n - 1) % n];
    const next = corners[(i + 1) % n];
    const u1 = { x: (prev.x - v.x) / dist(prev, v), y: (prev.y - v.y) / dist(prev, v) };
    const u2 = { x: (next.x - v.x) / dist(next, v), y: (next.y - v.y) / dist(next, v) };
    const theta = Math.acos(Math.max(-1, Math.min(1, u1.x * u2.x + u1.y * u2.y)));
    const t = r / Math.tan(theta / 2);
    const bx = u1.x + u2.x;
    const by = u1.y + u2.y;
    const bl = Math.hypot(bx, by);
    const centre = { x: v.x + (bx / bl) * (r / Math.sin(theta / 2)), y: v.y + (by / bl) * (r / Math.sin(theta / 2)) };
    const t1 = { x: v.x + u1.x * t, y: v.y + u1.y * t };
    const t2 = { x: v.x + u2.x * t, y: v.y + u2.y * t };
    const a1 = Math.atan2(t1.y - centre.y, t1.x - centre.x);
    const sweep = wrapAngle(Math.atan2(t2.y - centre.y, t2.x - centre.x) - a1);
    out.push(...arc(centre.x, centre.y, r, a1, a1 + sweep, Math.PI / 30));
  });
  return out;
}

/** Re-sample a polyline at (nearly) uniform arc length steps; duplicate points are dropped. */
export function resample(points, step, closed = true) {
  const pts = [];
  for (const p of points) if (!pts.length || dist(p, pts[pts.length - 1]) > 1e-6) pts.push(p);
  if (closed && dist(pts[0], pts[pts.length - 1]) < 1e-6) pts.pop();
  const loop = closed ? [...pts, pts[0]] : pts;
  let total = 0;
  for (let i = 0; i + 1 < loop.length; i++) total += dist(loop[i], loop[i + 1]);
  const count = Math.max(2, Math.round(total / step));
  const out = [];
  let seg = 0;
  let segStart = 0;
  const segCount = loop.length - 1;
  const want = closed ? count : count + 1;
  for (let k = 0; k < want; k++) {
    const target = (total * k) / (closed ? count : count);
    while (seg < segCount - 1 && segStart + dist(loop[seg], loop[seg + 1]) < target) {
      segStart += dist(loop[seg], loop[seg + 1]);
      seg++;
    }
    const len = dist(loop[seg], loop[seg + 1]);
    const f = len === 0 ? 0 : Math.min(1, (target - segStart) / len);
    out.push({
      x: loop[seg].x + (loop[seg + 1].x - loop[seg].x) * f,
      y: loop[seg].y + (loop[seg + 1].y - loop[seg].y) * f,
    });
  }
  return out;
}

/**
 * Offset a polyline sideways by `offset` (positive = right of travel) using
 * mitred joins at the vertices.
 */
export function offsetPolyline(points, offset, closed = false) {
  const n = points.length;
  const dir = (a, b) => {
    const l = dist(a, b) || 1;
    return { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
  };
  return points.map((p, i) => {
    const hasPrev = closed || i > 0;
    const hasNext = closed || i < n - 1;
    const d0 = hasPrev ? dir(points[(i + n - 1) % n], p) : dir(p, points[i + 1]);
    const d1 = hasNext ? dir(p, points[(i + 1) % n]) : d0;
    const n0 = { x: -d0.y, y: d0.x };
    const n1 = { x: -d1.y, y: d1.x };
    let mx = n0.x + n1.x;
    let my = n0.y + n1.y;
    const ml = Math.hypot(mx, my) || 1;
    mx /= ml;
    my /= ml;
    const scale = offset / Math.max(0.3, mx * n0.x + my * n0.y);
    return { x: p.x + mx * scale, y: p.y + my * scale };
  });
}

/**
 * Asphalt polygons (quads) covering a centreline of the given width.
 * @returns {{x:number,y:number}[][]}
 */
export function ring(centre, width, closed = true) {
  const left = offsetPolyline(centre, -width / 2, closed);
  const right = offsetPolyline(centre, width / 2, closed);
  const quads = [];
  const last = closed ? centre.length : centre.length - 1;
  for (let i = 0; i < last; i++) {
    const j = (i + 1) % centre.length;
    quads.push([left[i], left[j], right[j], right[i]].map(pt));
  }
  return quads;
}

/** Split a polyline into wall pieces, dropping the segments whose midpoint satisfies `cut`. */
export function wallRuns(points, closed, cut) {
  const n = points.length;
  const segs = closed ? n : n - 1;
  const keep = Array.from({ length: segs }, (_, i) => {
    const a = points[i];
    const b = points[(i + 1) % n];
    return !cut({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  });
  if (keep.every(Boolean)) return [{ points: points.map(pt), closed }];
  const first = closed ? keep.indexOf(false) + 1 : 0;
  const runs = [];
  let run = null;
  for (let k = 0; k < segs; k++) {
    const i = (first + k) % segs;
    if (!keep[i]) {
      run = null;
      continue;
    }
    if (!run) {
      run = [points[i]];
      runs.push(run);
    }
    run.push(points[(i + 1) % n]);
  }
  return runs.map((r) => ({ points: r.map(pt), closed: false }));
}

/** A closed centreline with arc-length addressing. */
export function createTrack(path, step = 8) {
  const pts = resample(path, step, true);
  const n = pts.length;
  const cum = [0];
  for (let i = 0; i < n; i++) cum.push(cum[i] + dist(pts[i], pts[(i + 1) % n]));
  const length = cum[n];

  function at(sRaw) {
    const s = ((sRaw % length) + length) % length;
    let i = 0;
    while (i < n - 1 && cum[i + 1] <= s) i++;
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const len = cum[i + 1] - cum[i] || 1;
    const f = (s - cum[i]) / len;
    const dx = (b.x - a.x) / len;
    const dy = (b.y - a.y) / len;
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, heading: Math.atan2(dy, dx), nx: -dy, ny: dx };
  }

  /** Arc length of the centreline point nearest to p. */
  function sOf(p) {
    let best = Infinity;
    let bestS = 0;
    for (let i = 0; i < n; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % n];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len2 = dx * dx + dy * dy;
      const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
      const d = Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
      if (d < best) {
        best = d;
        bestS = cum[i] + t * (cum[i + 1] - cum[i]);
      }
    }
    return bestS;
  }

  /** Point at arc length s, shifted `lat` to the right of travel. */
  function offsetAt(s, lat) {
    const p = at(s);
    return { x: p.x + p.nx * lat, y: p.y + p.ny * lat };
  }

  /** Polygon covering arc length s0..s1 between lateral offsets lat0 and lat1. */
  function band(s0, s1, lat0, lat1, bandStep = 8) {
    const count = Math.max(1, Math.ceil((s1 - s0) / bandStep));
    const along = Array.from({ length: count + 1 }, (_, k) => s0 + ((s1 - s0) * k) / count);
    return [...along.map((s) => offsetAt(s, lat1)), ...along.reverse().map((s) => offsetAt(s, lat0))].map(pt);
  }

  /** Self-crossings of the centreline: {s1, s2, x, y} with s1 < s2, sorted by s1. */
  function crossings() {
    const found = [];
    for (let i = 0; i < n; i++) {
      for (let j = i + 2; j < n; j++) {
        if (i === 0 && j === n - 1) continue;
        const h = segmentIntersection(pts[i], pts[(i + 1) % n], pts[j], pts[(j + 1) % n]);
        if (!h) continue;
        const segI = cum[i + 1] - cum[i];
        const segJ = cum[j + 1] - cum[j];
        const t2 = segmentIntersection(pts[j], pts[(j + 1) % n], pts[i], pts[(i + 1) % n]);
        found.push({ s1: cum[i] + h.t * segI, s2: cum[j] + t2.t * segJ, x: h.x, y: h.y });
      }
    }
    return found.sort((a, b) => a.s1 - b.s1);
  }

  return { points: pts, length, at, sOf, offsetAt, band, crossings };
}

function curvatureSpeed(track, s) {
  const reach = 25;
  const turn = Math.abs(wrapAngle(track.at(s + reach).heading - track.at(s - reach).heading));
  const radius = (2 * reach) / Math.max(turn, 1e-6);
  return Math.max(0.35, Math.min(1, radius / 300));
}

/**
 * Assemble a full circuit from a centreline and a few placement hints.
 *
 * Positions along the loop are arc lengths; `f` values are fractions of the
 * loop length measured from the start line.
 *
 * @param {object} spec
 * @param {string} spec.id
 * @param {string} spec.name
 * @param {ReturnType<typeof createTrack>} spec.track
 * @param {number} spec.startS arc length of the start line
 * @param {number} [spec.width] road width, TRACK_WIDTH by default
 * @param {number[]} spec.checkpoints fractions after the start line, in lap order
 * @param {{crossing: number, pass: 1|2}[]} [spec.bridges] which self-crossing gets a bridge and on which pass
 * @param {{from, to, width, gateAt}} spec.corridor straight shortcut road between two centreline points
 * @param {{f:number, length:number, lat0:number, lat1:number}[]} [spec.sand]
 * @param {{f:number, length:number, kinds:string[]}[]} spec.zones
 * @param {number} [spec.wrenchCount]
 * @returns {import('../schema.js').Circuit}
 */
export function buildCircuit(spec) {
  const { track, startS } = spec;
  const trackWidth = spec.width ?? TRACK_WIDTH;
  const half = trackWidth / 2;
  const L = track.length;
  const centre = track.points;

  // Bridges over the self-crossings.
  const crossings = track.crossings();
  const bridges = (spec.bridges ?? []).map(({ crossing, pass }) => {
    const c = crossings[crossing];
    const s = pass === 1 ? c.s1 : c.s2;
    const pts = [];
    for (let d = -110; d <= 110; d += 20) pts.push(track.at(s + d));
    return { points: pts.map(pt), width: trackWidth };
  });

  // Straight shortcut corridor.
  const { from, to, width: cw, gateAt } = spec.corridor;
  const cl = dist(from, to);
  const cd = { x: (to.x - from.x) / cl, y: (to.y - from.y) / cl };
  const cn = { x: -cd.y, y: cd.x };
  const along = (d, lat) => pt({ x: from.x + cd.x * d + cn.x * lat, y: from.y + cd.y * d + cn.y * lat });
  const corridorPolygon = [along(0, -cw / 2), along(cl, -cw / 2), along(cl, cw / 2), along(0, cw / 2)];

  // Walls along both track edges, open at bridges and at the shortcut mouths.
  const onBridgeBand = (p) =>
    bridges.some((b) =>
      b.points.some((a, i) => i + 1 < b.points.length && pointNearSegmentBody(p, a, b.points[i + 1], half + 3)));
  const cut = (p) => onBridgeBand(p) || pointInPolygon(p, corridorPolygon);
  const walls = [
    ...wallRuns(offsetPolyline(centre, -half, true), true, cut),
    ...wallRuns(offsetPolyline(centre, half, true), true, cut),
    { points: [along(half, -cw / 2), along(cl - half, -cw / 2)], closed: false },
    { points: [along(half, cw / 2), along(cl - half, cw / 2)], closed: false },
  ];

  const after = (f) => startS + f * L;
  const surfaces = [
    { type: 'grass', polygon: [{ x: 0, y: 0 }, { x: FIELD.width, y: 0 }, { x: FIELD.width, y: FIELD.height }, { x: 0, y: FIELD.height }] },
    ...ring(centre, trackWidth, true).map((polygon) => ({ type: 'asphalt', polygon })),
    { type: 'asphalt', polygon: corridorPolygon },
    ...(spec.sand ?? []).map((s) => ({
      type: 'sand',
      polygon: track.band(after(s.f) - s.length / 2, after(s.f) + s.length / 2, s.lat0, s.lat1),
    })),
  ];

  // Start line, with 4 grid slots in two rows behind it.
  const sp = track.at(startS);
  const startLine = {
    a: pt(track.offsetAt(startS, -half)),
    b: pt(track.offsetAt(startS, half)),
    direction: round1(sp.heading * 1000) / 1000,
  };
  const grid = [];
  for (const behind of [30, 70]) {
    for (const lat of [-14, 14]) {
      const p = track.offsetAt(startS - behind, lat);
      grid.push({ ...pt(p), heading: startLine.direction });
    }
  }

  const checkpoints = spec.checkpoints.map((f) => ({
    a: pt(track.offsetAt(after(f), -half)),
    b: pt(track.offsetAt(after(f), half)),
  }));

  // Racing line along the whole loop, slower in corners.
  const count = Math.ceil(L / 30);
  const raw = Array.from({ length: count }, (_, k) => curvatureSpeed(track, startS + ((k + 0.5) * L) / count));
  const racingLine = raw.map((_, k) => {
    const p = track.at(startS + ((k + 0.5) * L) / count);
    const speed = Math.min(raw[(k + count - 1) % count], raw[k], raw[(k + 1) % count]);
    return { ...pt(p), speed: Math.round(speed * 100) / 100 };
  });

  const obstacleZones = spec.zones.map((z) => ({
    polygon: track.band(after(z.f) - z.length / 2, after(z.f) + z.length / 2, -18, 18),
    kinds: z.kinds,
  }));

  const circuit = {
    id: spec.id,
    name: spec.name,
    width: FIELD.width,
    height: FIELD.height,
    surfaces,
    walls,
    bridges,
    startLine,
    grid,
    checkpoints,
    gate: {
      a: along(gateAt, -cw / 2),
      b: along(gateAt, cw / 2),
      shortcut: { a: pt(from), b: pt(to) },
    },
    racingLine,
    obstacleZones,
    wrenchSpawns: [],
  };

  // Wrench spawns sit a small offset off the racing line, on plain asphalt
  // and not on a bridge, so they are placed once the surfaces exist.
  const wrenchCount = spec.wrenchCount ?? 8;
  for (let i = 0; i < wrenchCount; i++) {
    const lat = i % 2 === 0 ? 10 : -10;
    let s = startS + ((i + 0.5) * L) / wrenchCount;
    for (let tries = 0; tries < 20; tries++) {
      const p = pt(track.offsetAt(s, lat));
      if (surfaceAt(circuit, p) === 'asphalt' && !bridgeStatus(circuit, p).onBridge && !bridgeStatus(circuit, p).fallen) {
        circuit.wrenchSpawns.push(p);
        break;
      }
      s += 40;
    }
  }
  return circuit;
}

/** True when p projects onto the body of segment a-b and is within `halfWidth` of it. */
function pointNearSegmentBody(p, a, b, halfWidth) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
  return t >= 0 && t <= 1 && distancePointSegment(p, a, b) <= halfWidth;
}
