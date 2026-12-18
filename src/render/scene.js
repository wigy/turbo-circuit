import { theme } from './theme.js';
import { getPattern } from './textures.js';

function pathPoints(ctx, pts, close) {
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  if (close) ctx.closePath();
}

const edgeKey = (p, q) => {
  const f = (v) => Math.round(v * 100);
  const k1 = `${f(p.x)},${f(p.y)}`;
  const k2 = `${f(q.x)},${f(q.y)}`;
  return k1 < k2 ? `${k1}|${k2}` : `${k2}|${k1}`;
};

/** Edges of asphalt polygons that are not shared with another asphalt polygon (the outer track edges). */
function outerAsphaltEdges(surfaces) {
  const counts = new Map();
  const edges = [];
  for (const surf of surfaces) {
    if (surf.type !== 'asphalt' || !surf.polygon || surf.polygon.length < 3) continue;
    const poly = surf.polygon;
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i];
      const q = poly[(i + 1) % poly.length];
      const key = edgeKey(p, q);
      counts.set(key, (counts.get(key) || 0) + 1);
      edges.push([p, q, key]);
    }
  }
  const asphalt = surfaces.filter((x) => x.type === 'asphalt' && x.polygon && x.polygon.length >= 3).map((x) => x.polygon);
  const out = [];
  for (const [p, q, key] of edges) {
    if (counts.get(key) !== 1) continue;
    // Walk the edge in short pieces and keep the runs that have open ground on at least one side.
    const len = Math.hypot(q.x - p.x, q.y - p.y);
    const n = Math.max(1, Math.ceil(len / 6));
    const at = (t) => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
    let runStart = null;
    for (let i = 0; i < n; i++) {
      const a = at(i / n);
      const b = at((i + 1) / n);
      if (isInterior(a, b, asphalt)) {
        if (runStart) out.push([runStart, a]);
        runStart = null;
      } else if (!runStart) runStart = a;
    }
    if (runStart) out.push([runStart, q]);
  }
  return out;
}

function inPolygon(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** True when both sides of the edge lie inside asphalt (e.g. a corridor edge lying across the road). */
function isInterior(p, q, asphalt) {
  const len = Math.hypot(q.x - p.x, q.y - p.y);
  if (!len) return false;
  const mx = (p.x + q.x) / 2;
  const my = (p.y + q.y) / 2;
  const nx = (-(q.y - p.y) / len) * 0.75;
  const ny = ((q.x - p.x) / len) * 0.75;
  const covered = (x, y) => asphalt.some((poly) => inPolygon(x, y, poly));
  return covered(mx + nx, my + ny) && covered(mx - nx, my - ny);
}

function strokeEdges(ctx, edges) {
  ctx.beginPath();
  for (const [p, q] of edges) {
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
  }
  ctx.stroke();
}

/**
 * surfaces = [{type: 'asphalt'|'grass'|'sand'|'gravel', polygon: [{x,y}]}]; drawn in order, filled by type.
 * Asphalt gets a shadow and a red/white kerb only on its outer edges (not on seams between asphalt pieces).
 */
const outerCache = new WeakMap();
const NO_EDGES = [];

/** Outer edges depend only on the static surfaces, so they are computed once per surfaces array. */
function cachedOuterEdges(list) {
  if (!Array.isArray(list)) return outerAsphaltEdges(list);
  let edges = outerCache.get(list);
  if (!edges) {
    edges = outerAsphaltEdges(list);
    outerCache.set(list, edges);
  }
  return edges;
}

export function drawTrack(ctx, surfaces) {
  const list = surfaces || NO_EDGES;
  const outer = cachedOuterEdges(list);
  if (outer.length) {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    // Soft drop shadow towards the bottom-right (light from the top-left): a wide stroke, offset.
    ctx.save();
    ctx.translate(theme.shadowOffset, theme.shadowOffset);
    ctx.strokeStyle = theme.trackShadow;
    ctx.lineWidth = theme.trackShadowWidth;
    ctx.shadowColor = theme.trackShadow;
    ctx.shadowBlur = theme.shadowBlur;
    strokeEdges(ctx, outer);
    ctx.shadowBlur = 0;
    ctx.restore();
  }
  let layered = false; // true once a non-grass surface was drawn
  for (const surf of list) {
    if (!surf.polygon || surf.polygon.length < 3) continue;
    // The cached background draws the base grass; only grass layered over other surfaces is filled here.
    if (surf.type === 'grass' && !layered) continue;
    if (surf.type !== 'grass') layered = true;
    pathPoints(ctx, surf.polygon, true);
    ctx.fillStyle = theme.surfaces[surf.type] ? getPattern(ctx, surf.type) : theme.track;
    ctx.fill();
    if (surf.type === 'sand' || surf.type === 'gravel') {
      ctx.lineJoin = 'round';
      ctx.strokeStyle = theme.surfaceOutline;
      ctx.lineWidth = theme.surfaceOutlineWidth;
      ctx.stroke();
    }
  }
  if (outer.length) {
    // Walls sit exactly on the outer edges and cover wallBaseWidth/2 of the asphalt, so the kerb is drawn
    // inside the asphalt: clip to the asphalt and stroke at twice the width, which keeps the inner half.
    ctx.save();
    ctx.beginPath();
    for (const surf of list) {
      if (surf.type !== 'asphalt' || !surf.polygon || surf.polygon.length < 3) continue;
      surf.polygon.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();
    }
    ctx.clip();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'butt';
    const kerbW = 2 * (theme.kerbWidth + theme.wallBaseWidth / 2);
    // Inner shade on the asphalt beside the kerb so it reads as raised.
    ctx.strokeStyle = theme.kerbShade;
    ctx.lineWidth = kerbW + 6;
    strokeEdges(ctx, outer);
    ctx.strokeStyle = theme.kerbRed;
    ctx.lineWidth = kerbW;
    strokeEdges(ctx, outer);
    ctx.setLineDash(theme.kerbDash);
    ctx.strokeStyle = theme.kerbWhite;
    strokeEdges(ctx, outer);
    // Subtle lit edge on the top-left side.
    ctx.setLineDash([]);
    ctx.translate(-0.8, -0.8);
    ctx.strokeStyle = theme.kerbHighlight;
    strokeEdges(ctx, outer);
    ctx.restore();
  }
}

/**
 * walls = [{points:[{x,y}], closed?: boolean}]; concrete barrier: ground shadow (bottom-right), concrete body,
 * thin lit top edge, and the red hazard dashes as paint on the concrete.
 */
export function drawWalls(ctx, walls) {
  for (const wall of walls || []) {
    if (!wall.points || wall.points.length < 2) continue;
    const closed = !!wall.closed;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.save();
    ctx.translate(theme.shadowOffset, theme.shadowOffset);
    pathPoints(ctx, wall.points, closed);
    ctx.strokeStyle = theme.wallShadow;
    ctx.lineWidth = theme.wallBaseWidth + 2;
    ctx.stroke();
    ctx.restore();
    pathPoints(ctx, wall.points, closed);
    ctx.strokeStyle = getPattern(ctx, 'concrete');
    ctx.lineWidth = theme.wallBaseWidth;
    ctx.stroke();
    ctx.save();
    ctx.translate(-1, -1);
    pathPoints(ctx, wall.points, closed);
    ctx.strokeStyle = theme.wallHighlight;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
    const [d1, d2] = theme.wallDash;
    ctx.save();
    pathPoints(ctx, wall.points, closed);
    ctx.globalAlpha = theme.wallPaintAlpha;
    ctx.lineWidth = theme.wallStripeWidth;
    ctx.setLineDash([d1, d2]);
    ctx.strokeStyle = theme.wallStripeRed;
    ctx.stroke();
    ctx.restore();
  }
}

function offsetSide(pts, d) {
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: p.x + (-(b.y - a.y) / len) * d, y: p.y + ((b.x - a.x) / len) * d };
  });
}

function drawPlanks(ctx, b) {
  const half = b.width / 2;
  const step = theme.bridgePlankSpacing;
  let next = step / 2; // distance along the whole centreline of the next plank
  let start = 0; // distance along the centreline at the current segment start
  ctx.strokeStyle = theme.bridgePlank;
  ctx.lineWidth = theme.bridgePlankWidth;
  ctx.beginPath();
  for (let i = 1; i < b.points.length; i++) {
    const p = b.points[i - 1];
    const q = b.points[i];
    const len = Math.hypot(q.x - p.x, q.y - p.y);
    if (!len) continue;
    const ux = (q.x - p.x) / len;
    const uy = (q.y - p.y) / len;
    while (next - start <= len) {
      const d = next - start;
      const x = p.x + ux * d;
      const y = p.y + uy * d;
      ctx.moveTo(x - uy * half, y + ux * half);
      ctx.lineTo(x + uy * half, y - ux * half);
      next += step;
    }
    start += len;
  }
  ctx.stroke();
}

/** bridges = [{points: [{x,y}], width}] centreline with width; deck filled once, rails on both sides. */
const bridgeCache = new WeakMap();

function bridgeGeometry(b) {
  let g = bridgeCache.get(b);
  if (!g) {
    const left = offsetSide(b.points, b.width / 2);
    const right = offsetSide(b.points, -b.width / 2);
    const outline = [...left, ...[...right].reverse()];
    const so = theme.bridgeShadowOffset;
    g = { left, right, outline, shadow: outline.map((p) => ({ x: p.x + so, y: p.y + so })) };
    bridgeCache.set(b, g);
  }
  return g;
}

export function drawBridges(ctx, bridges) {
  for (const b of bridges || []) {
    if (!b.points || b.points.length < 2) continue;
    const { left, right, outline, shadow } = bridgeGeometry(b);
    pathPoints(ctx, shadow, true);
    ctx.fillStyle = theme.bridgeShadow;
    ctx.save();
    ctx.shadowColor = theme.bridgeShadow;
    ctx.shadowBlur = theme.shadowBlur;
    ctx.fill();
    ctx.restore();
    pathPoints(ctx, outline, true);
    ctx.fillStyle = getPattern(ctx, 'wood');
    ctx.fill();
    ctx.strokeStyle = theme.bridgeDeckEdge;
    ctx.lineWidth = theme.bridgeDeckEdgeWidth;
    ctx.stroke();
    drawPlanks(ctx, b);
    for (const side of [left, right]) {
      // Steel rail with a shadow line (bottom-right) and a highlight line (top-left).
      for (const [dx, color, width, steel] of [
        [1.4, theme.bridgeRailShadow, theme.bridgeRailWidth, false],
        [0, null, theme.bridgeRailWidth, true],
        [-0.7, theme.bridgeRailHighlight, 1, false],
      ]) {
        ctx.save();
        ctx.translate(dx, dx);
        pathPoints(ctx, side, false);
        ctx.strokeStyle = steel ? getPattern(ctx, 'steel') : color;
        ctx.lineWidth = width;
        ctx.stroke();
        ctx.restore();
      }
    }
  }
}

/** line = {a: {x,y}, b: {x,y}}; checkered strip of theme.startCheckRows rows along a->b. */
export function drawStartLine(ctx, line) {
  if (!line) return;
  const { a, b } = line;
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (!len) return;
  const rows = theme.startCheckRows;
  const size = theme.startLineWidth * 2 / rows;
  const cols = Math.max(1, Math.round(len / size));
  const ux = (b.x - a.x) / len;
  const uy = (b.y - a.y) / len;
  const nx = -uy;
  const ny = ux;
  const cw = len / cols;
  const total = rows * size;
  const quad = (c, r) => {
    const s0 = c * cw;
    const t0 = -total / 2 + r * size;
    const pt = (s, t) => [a.x + ux * s + nx * t, a.y + uy * s + ny * t];
    const [x1, y1] = pt(s0, t0);
    ctx.moveTo(x1, y1);
    for (const [s, t] of [[s0 + cw, t0], [s0 + cw, t0 + size], [s0, t0 + size]]) {
      const [x, y] = pt(s, t);
      ctx.lineTo(x, y);
    }
    ctx.closePath();
  };
  // Light base strip, then dark squares on alternating cells.
  const pt = (s, t) => ({ x: a.x + ux * s + nx * t, y: a.y + uy * s + ny * t });
  const base = [pt(0, -total / 2), pt(len, -total / 2), pt(len, total / 2), pt(0, total / 2)];
  ctx.save();
  ctx.globalAlpha = theme.startLineAlpha; // paint over asphalt: a little of the road shows through
  pathPoints(ctx, base, true);
  ctx.fillStyle = theme.startCheckLight;
  ctx.fill();
  ctx.fillStyle = theme.startCheckDark;
  ctx.beginPath();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) if ((r + c) % 2 === 0) quad(c, r);
  }
  ctx.fill();
  // Faint asphalt grain over the paint.
  ctx.globalAlpha = theme.startLineGrain;
  pathPoints(ctx, base, true);
  ctx.fillStyle = getPattern(ctx, 'asphalt');
  ctx.fill();
  ctx.restore();
}

function sphere(ctx, p, r, light, mid, dark) {
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  const g = ctx.createRadialGradient ? ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.35, r * 0.1, p.x, p.y, r) : null;
  if (g && g.addColorStop) {
    g.addColorStop(0, light);
    g.addColorStop(0.55, mid);
    g.addColorStop(1, dark);
    ctx.fillStyle = g;
  } else ctx.fillStyle = mid;
  ctx.fill();
}

/**
 * gate = {a, b, shortcut}. Closed: striped steel barrier with a bevelled highlight and metal-sphere posts.
 * Open: green dashed guide with a soft glow and lit lamps at the ends, pulsing with `time` (seconds).
 */
export function drawGate(ctx, gate, open, time = 0) {
  if (!gate) return;
  const { a, b } = gate;
  if (!open) {
    const [d1, d2] = theme.gateStripeDash;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = theme.gateStripeDark;
    ctx.lineWidth = theme.gateClosedWidth;
    ctx.stroke();
    ctx.save();
    ctx.setLineDash([d1, d2]);
    ctx.strokeStyle = theme.gateClosed;
    ctx.stroke();
    // Bevel: thin highlight along the lit (top-left) edge.
    ctx.setLineDash([]);
    ctx.translate(-theme.gateClosedWidth * 0.3, -theme.gateClosedWidth * 0.3);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = theme.gateHighlight;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
    for (const p of [a, b]) sphere(ctx, p, theme.gatePostRadius, theme.gatePostHighlight, theme.gatePost, theme.gatePostShade);
    return;
  }
  ctx.save();
  ctx.setLineDash(theme.gateOpenGuideDash);
  ctx.shadowColor = theme.gateGlow;
  ctx.shadowBlur = theme.gateGlowBlur;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.strokeStyle = theme.gateOpenGuideColor;
  ctx.lineWidth = theme.gateOpenGuideWidth;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.shadowBlur = 0;
  ctx.restore();
  const pulse = 1 + theme.gatePulseAmount * Math.sin((time || 0) * theme.gatePulseSpeed);
  const r = theme.gateMarkerRadius * pulse;
  for (const p of [a, b]) sphere(ctx, p, r, theme.gateLampCore, theme.gateOpenMarker, theme.gateGlow);
}
