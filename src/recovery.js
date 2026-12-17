// Helicopter Recovery logic: safe placement point and recovery state machine.
// Pure logic, no DOM access. `car.progress` is the arc length (px) along the
// track centerline within the current lap, in [0, lapLength).

export const RECOVERY = Object.freeze({
  WAIT: 0.5,
  FLY_IN: 1.5,
  DROP: 0.5,
  SAMPLE_STEP: 10,
  OBSTACLE_MARGIN: 20,
  GATE_MARGIN: 40,
  CAR_MARGIN: 50,
});

const PHASES = [
  ['wait', RECOVERY.WAIT],
  ['flyIn', RECOVERY.FLY_IN],
  ['drop', RECOVERY.DROP],
];

function segments(track) {
  const pts = track.centerline;
  const segs = [];
  let total = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    segs.push({ a, b, len, start: total });
    total += len;
  }
  return { segs, total };
}

function pointAt(info, s) {
  const { segs, total } = info;
  const d = ((s % total) + total) % total;
  let seg = segs[segs.length - 1];
  for (const sg of segs) {
    if (d < sg.start + sg.len) { seg = sg; break; }
  }
  const t = seg.len > 0 ? (d - seg.start) / seg.len : 0;
  return {
    x: seg.a.x + (seg.b.x - seg.a.x) * t,
    y: seg.a.y + (seg.b.y - seg.a.y) * t,
    angle: Math.atan2(seg.b.y - seg.a.y, seg.b.x - seg.a.x),
  };
}

function nearestProgress(info, x, y) {
  let best = Infinity;
  let bestS = 0;
  for (let s = 0; s < info.total; s += RECOVERY.SAMPLE_STEP) {
    const p = pointAt(info, s);
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < best) { best = d; bestS = s; }
  }
  return bestS;
}

function inPolygon(p, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) &&
        p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

function activeOthers(car, otherCars) {
  return (otherCars || []).filter((c) => c !== car && c.id !== car.id && c.state !== 'destroyed');
}

function minCarDistance(p, others) {
  let m = Infinity;
  for (const c of others) m = Math.min(m, Math.hypot(c.x - p.x, c.y - p.y));
  return m;
}

function isBlocked(track, p, others) {
  for (const b of track.bridges || []) {
    if (inPolygon(p, b.polygon)) return true;
  }
  for (const o of track.obstacles || []) {
    if (Math.hypot(p.x - o.x, p.y - o.y) < o.r + RECOVERY.OBSTACLE_MARGIN) return true;
  }
  const g = track.gate;
  if (g) {
    if (Math.hypot(p.x - g.x, p.y - g.y) < (g.r || 0) + RECOVERY.GATE_MARGIN) return true;
    if (g.shortcut && inPolygon(p, g.shortcut)) return true;
  }
  return minCarDistance(p, others) < RECOVERY.CAR_MARGIN;
}

export function findSafePoint(track, car, otherCars) {
  const info = segments(track);
  const others = activeOthers(car, otherCars);
  const from = Number.isFinite(car.progress) ? car.progress : nearestProgress(info, car.x, car.y);
  const count = Math.max(1, Math.floor(info.total / RECOVERY.SAMPLE_STEP));
  let fallback = null;
  let fallbackDist = -Infinity;
  for (let k = 0; k < count; k++) {
    // Only walk backwards from the car's progress, never ahead of it.
    const p = pointAt(info, from - k * RECOVERY.SAMPLE_STEP);
    if (!isBlocked(track, p, others)) return p;
    const d = minCarDistance(p, others);
    if (d > fallbackDist) { fallbackDist = d; fallback = p; }
  }
  return fallback;
}

export function isRecovering(car) {
  return !!car.recovery;
}

export function startRecovery(car, track, otherCars, now = 0) {
  if (isRecovering(car)) return;
  car.state = 'destroyed';
  car.recovery = {
    phase: 'wait',
    t: 0,
    startedAt: now,
    track,
    target: findSafePoint(track, car, otherCars),
  };
}

export function updateRecovery(car, dt, otherCars) {
  const r = car.recovery;
  if (!r) return;
  let left = dt;
  for (;;) {
    const idx = PHASES.findIndex(([name]) => name === r.phase);
    const dur = PHASES[idx][1];
    if (r.t + left < dur - 1e-9) { r.t += left; return; }
    left -= dur - r.t;
    r.t = 0;
    if (idx === PHASES.length - 1) {
      car.x = r.target.x;
      car.y = r.target.y;
      car.angle = r.target.angle;
      car.speed = 0;
      car.vx = 0;
      car.vy = 0;
      car.controlLossTimer = 0;
      car.state = 'driving';
      car.recovery = null;
      return;
    }
    r.phase = PHASES[idx + 1][0];
    if (r.phase === 'drop') {
      const others = activeOthers(car, otherCars);
      if (minCarDistance(r.target, others) < RECOVERY.CAR_MARGIN) {
        r.target = findSafePoint(r.track, car, otherCars);
      }
    }
  }
}
