import { theme } from './theme.js';

function pathPoints(ctx, pts, close) {
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  if (close) ctx.closePath();
}

/** circuit.track = { outline: [{x,y}], infield?: [{x,y}] } */
export function drawTrack(ctx, track) {
  if (!track || !track.outline || track.outline.length < 2) return;
  pathPoints(ctx, track.outline, true);
  ctx.fillStyle = theme.track;
  ctx.fill();
  ctx.strokeStyle = theme.trackEdge;
  ctx.lineWidth = theme.trackEdgeWidth;
  ctx.stroke();
  if (track.infield && track.infield.length > 2) {
    pathPoints(ctx, track.infield, true);
    ctx.fillStyle = theme.infield;
    ctx.fill();
    ctx.strokeStyle = theme.trackEdge;
    ctx.lineWidth = theme.trackEdgeWidth;
    ctx.stroke();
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

/** bridges = [{x,y,width,height,angle?}] centred rectangles; deck along width, rails on long sides. */
export function drawBridges(ctx, bridges) {
  for (const b of bridges || []) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle || 0);
    const hw = b.width / 2;
    const hh = b.height / 2;
    ctx.fillStyle = theme.bridgeDeck;
    ctx.fillRect(-hw, -hh, b.width, b.height);
    ctx.strokeStyle = theme.bridgeRail;
    ctx.lineWidth = theme.bridgeRailWidth;
    ctx.beginPath();
    ctx.moveTo(-hw, -hh);
    ctx.lineTo(hw, -hh);
    ctx.moveTo(-hw, hh);
    ctx.lineTo(hw, hh);
    ctx.stroke();
    ctx.restore();
  }
}

/** line = {x1,y1,x2,y2} */
export function drawStartLine(ctx, line) {
  if (!line) return;
  ctx.beginPath();
  ctx.moveTo(line.x1, line.y1);
  ctx.lineTo(line.x2, line.y2);
  ctx.strokeStyle = theme.startLine;
  ctx.lineWidth = theme.startLineWidth;
  ctx.stroke();
}

/** Closed: solid wall segment. Open: gap with green markers at both ends. */
export function drawGate(ctx, gate, open) {
  if (!gate) return;
  if (!open) {
    ctx.beginPath();
    ctx.moveTo(gate.x1, gate.y1);
    ctx.lineTo(gate.x2, gate.y2);
    ctx.strokeStyle = theme.gateClosed;
    ctx.lineWidth = theme.gateClosedWidth;
    ctx.stroke();
    return;
  }
  ctx.fillStyle = theme.gateOpenMarker;
  for (const [x, y] of [[gate.x1, gate.y1], [gate.x2, gate.y2]]) {
    ctx.beginPath();
    ctx.arc(x, y, theme.gateMarkerRadius, 0, Math.PI * 2);
    ctx.fill();
  }
}
