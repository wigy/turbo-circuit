import { theme } from './theme.js';

function pathPoints(ctx, pts, close) {
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  if (close) ctx.closePath();
}

/** surfaces = [{type: 'asphalt'|'grass'|'sand'|'gravel', polygon: [{x,y}]}]; drawn in order, filled by type. */
export function drawTrack(ctx, surfaces) {
  for (const surf of surfaces || []) {
    if (!surf.polygon || surf.polygon.length < 3) continue;
    pathPoints(ctx, surf.polygon, true);
    ctx.fillStyle = theme.surfaces[surf.type] || theme.track;
    ctx.fill();
    if (surf.type === 'asphalt') {
      ctx.strokeStyle = theme.trackEdge;
      ctx.lineWidth = theme.trackEdgeWidth;
      ctx.stroke();
    }
  }
}

/** walls = [{points:[{x,y}], closed?: boolean}]; one stroked path per wall. */
export function drawWalls(ctx, walls) {
  for (const wall of walls || []) {
    if (!wall.points || wall.points.length < 2) continue;
    pathPoints(ctx, wall.points, !!wall.closed);
    ctx.strokeStyle = theme.wall;
    ctx.lineWidth = theme.wallWidth;
    ctx.stroke();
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

/** bridges = [{points: [{x,y}], width}] centreline with width; deck filled once, rails on both sides. */
export function drawBridges(ctx, bridges) {
  for (const b of bridges || []) {
    if (!b.points || b.points.length < 2) continue;
    const left = offsetSide(b.points, b.width / 2);
    const right = offsetSide(b.points, -b.width / 2);
    pathPoints(ctx, [...left, ...right.reverse()], true);
    ctx.fillStyle = theme.bridgeDeck;
    ctx.fill();
    ctx.strokeStyle = theme.bridgeDeckEdge;
    ctx.lineWidth = theme.bridgeDeckEdgeWidth;
    ctx.stroke();
    ctx.strokeStyle = theme.bridgeRail;
    ctx.lineWidth = theme.bridgeRailWidth;
    for (const side of [left, offsetSide(b.points, -b.width / 2)]) {
      pathPoints(ctx, side, false);
      ctx.stroke();
    }
  }
}

/** line = {a: {x,y}, b: {x,y}} */
export function drawStartLine(ctx, line) {
  if (!line) return;
  ctx.beginPath();
  ctx.moveTo(line.a.x, line.a.y);
  ctx.lineTo(line.b.x, line.b.y);
  ctx.strokeStyle = theme.startLine;
  ctx.lineWidth = theme.startLineWidth;
  ctx.stroke();
}

/** gate = {a, b, shortcut}. Closed: solid wall segment. Open: dashed guide with green markers at both ends. */
export function drawGate(ctx, gate, open) {
  if (!gate) return;
  const { a, b } = gate;
  if (!open) {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = theme.gateClosed;
    ctx.lineWidth = theme.gateClosedWidth;
    ctx.stroke();
    return;
  }
  ctx.save();
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.strokeStyle = theme.gateOpenGuide;
  ctx.lineWidth = theme.gateOpenGuideWidth;
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = theme.gateOpenMarker;
  for (const p of [a, b]) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, theme.gateMarkerRadius, 0, Math.PI * 2);
    ctx.fill();
  }
}
