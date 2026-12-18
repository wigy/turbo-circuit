import { theme } from './theme.js';
import { drawCarBody } from './carSprite.js';

const FALL_DURATION = 1;

const TAU = Math.PI * 2;

function addStops(g, stops) {
  if (g && g.addColorStop) stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}

function radial(ctx, x, y, r0, r1, stops) {
  return addStops(ctx.createRadialGradient(x, y, r0, x, y, r1), stops);
}

/** Soft ground shadow: light is top-left, so it is offset to the bottom-right in world space. */
function groundShadow(ctx, x, y, rx, ry, offset = theme.shadowOffset, alpha = 1) {
  ctx.save();
  ctx.translate(x + offset, y + offset);
  ctx.scale(1, ry / rx);
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = radial(ctx, 0, 0, rx * 0.2, rx, [[0, theme.objectShadow], [1, 'rgba(0,0,0,0)']]);
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function fireball(ctx, elapsed) {
  const pulse = 1 + 0.15 * Math.sin(elapsed * 20);
  const r = 18 * pulse;
  ctx.fillStyle = radial(ctx, 0, 0, 0, r * 1.5, [[0, theme.fire[3]], [1, 'rgba(30,30,30,0)']]);
  ctx.beginPath();
  ctx.arc(0, -4, r * 1.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = radial(ctx, 0, 0, 0, r, [[0, theme.fire[0]], [0.35, theme.fire[1]], [0.7, theme.fire[2]], [1, 'rgba(255,60,0,0)']]);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = theme.ember;
  for (let i = 0; i < 6; i++) {
    const a = i * 1.7 + elapsed * 3;
    const d = 10 + ((elapsed * 18 + i * 7) % 16);
    ctx.beginPath();
    ctx.arc(Math.cos(a) * d, Math.sin(a) * d, 0.9, 0, TAU);
    ctx.fill();
  }
}

/** elapsed (seconds) drives all animation; entities are never modified. */
export function drawCar(ctx, car, elapsed = 0) {
  if (car.hidden) return; // carried by a helicopter
  const color = car.color || theme.computerColors[0];
  const angle = car.angle || 0;
  ctx.save();
  if (car.state === 'destroyed') {
    ctx.translate(car.x, car.y);
    groundShadow(ctx, 0, 0, 18, 12);
    ctx.rotate(angle);
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = theme.carCharred;
    ctx.fillRect(-13, -7, 26, 14); // charred wreck
    ctx.globalAlpha = 1;
    fireball(ctx, elapsed);
    ctx.restore();
    return;
  }
  let fade = 1;
  let k = 1;
  if (car.state === 'falling') {
    // Progress from the fall start time (seconds of race.elapsed) over FALL_DURATION.
    const p = Math.min(1, Math.max(0, (elapsed - (car.fallStart ?? elapsed)) / FALL_DURATION));
    k = 1 - 0.8 * p;
    fade = 1 - p;
    ctx.globalAlpha = fade;
  }
  ctx.translate(car.x, car.y);
  groundShadow(ctx, 0, 0, 17 * k, 10 * k, theme.shadowOffset * k); // before rotating: shadow is world-aligned
  ctx.rotate(angle);
  if (car.state === 'falling') ctx.scale(k, k);
  if (car.state === 'outOfControl') {
    // Tyre smoke puffs behind the car.
    for (let i = 0; i < 3; i++) {
      const ph = (elapsed * 2 + i / 3) % 1;
      ctx.fillStyle = radial(ctx, -14 - ph * 14, (i - 1) * 3, 0, 3 + ph * 4, [[0, theme.smoke], [1, 'rgba(210,210,215,0)']]);
      ctx.beginPath();
      ctx.arc(-14 - ph * 14, (i - 1) * 3, 3 + ph * 4, 0, TAU);
      ctx.fill();
    }
  }
  drawCarBody(ctx, color);
  if (car.isHuman) {
    ctx.rotate(-angle);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`P${(car.playerIndex || 0) + 1}`, 0, -14);
  }
  if (car.state === 'outOfControl') {
    // Subtle rotating skid-arc.
    ctx.rotate(elapsed * 10);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 1.2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Deterministic hash noise in [0,1) from integers. */
function noise(a, b) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const OIL_POINTS = 24;
/** Irregular puddle outline: a seeded noisy radius that is stable per puddle position. Within h.radius. */
export function oilOutline(h) {
  const sx = Math.round(h.x * 10);
  const sy = Math.round(h.y * 10);
  const pts = [];
  for (let i = 0; i < OIL_POINTS; i++) {
    const a = (i / OIL_POINTS) * TAU;
    const r = h.radius * (0.82 + 0.18 * noise(sx + i * 31, sy));
    pts.push([Math.cos(a) * r, Math.sin(a) * r * 0.75]);
  }
  return pts;
}

export function drawOil(ctx, h, elapsed = 0) {
  const pts = oilOutline(h);
  ctx.save();
  ctx.translate(h.x, h.y);
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = radial(ctx, -h.radius * 0.2, -h.radius * 0.15, 0, h.radius, [[0, '#2a2a33'], [0.6, theme.oil], [1, '#050508']]);
  ctx.fill();
  // Thin-film rainbow sheen that drifts slowly.
  ctx.save();
  ctx.clip();
  const d = Math.sin(elapsed * 0.6) * h.radius * 0.4;
  ctx.fillStyle = addStops(ctx.createLinearGradient(-h.radius + d, -h.radius, h.radius + d, h.radius), [
    [0, 'rgba(255,0,120,0)'], [0.25, 'rgba(120,60,255,0.35)'], [0.5, 'rgba(0,200,255,0.30)'],
    [0.75, 'rgba(80,255,120,0.25)'], [1, 'rgba(255,200,0,0)'],
  ]);
  ctx.fillRect(-h.radius, -h.radius, h.radius * 2, h.radius * 2);
  ctx.restore();
  // Specular highlight (top-left light).
  ctx.fillStyle = theme.oilSheen;
  ctx.globalAlpha = 0.6;
  ctx.beginPath();
  ctx.ellipse(-h.radius * 0.3, -h.radius * 0.25, h.radius * 0.3, h.radius * 0.12, -0.5, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export function drawTornado(ctx, h, elapsed = 0) {
  const R = h.radius;
  groundShadow(ctx, h.x, h.y, R * 0.9, R * 0.5, 3);
  ctx.save();
  ctx.translate(h.x, h.y);
  // Layered translucent rings, darker toward the core.
  for (let i = 0; i < 4; i++) {
    const f = (i + 1) / 4;
    ctx.fillStyle = radial(ctx, 0, 0, R * f * 0.3, R * f, [[0, theme.dust[1]], [1, 'rgba(130,110,85,0)']]);
    ctx.beginPath();
    ctx.arc(0, 0, R * f, 0, TAU);
    ctx.fill();
  }
  ctx.rotate(elapsed * 6);
  ctx.strokeStyle = theme.dust[1];
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const a = t * Math.PI * 6;
    const r = t * R;
    if (i === 0) ctx.moveTo(0, 0);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.stroke();
  // Spiral dust particles and orbiting debris.
  ctx.fillStyle = theme.dust[0];
  for (let i = 0; i < 14; i++) {
    const t = (i + 1) / 14;
    const a = t * Math.PI * 5 + elapsed * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * R * t, Math.sin(a) * R * t, 1.5 + t, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#4a3f33';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU - elapsed * 4;
    ctx.fillRect(Math.cos(a) * R * 0.8 - 1, Math.sin(a) * R * 0.8 - 1, 2, 2);
  }
  // Darker core.
  ctx.fillStyle = radial(ctx, 0, 0, 0, R * 0.3, [[0, 'rgba(50,40,32,0.6)'], [1, 'rgba(50,40,32,0)']]);
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.3, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export function drawHazard(ctx, h, elapsed = 0) {
  if (h.type === 'oil') drawOil(ctx, h, elapsed);
  else if (h.type === 'tornado') drawTornado(ctx, h, elapsed);
}

export function drawWrench(ctx, w, elapsed = 0) {
  groundShadow(ctx, w.x, w.y, 11, 6, 3);
  ctx.save();
  ctx.translate(w.x, w.y);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = addStops(ctx.createLinearGradient(-5, 0, 5, 0), theme.chrome.map((c, i) => [i / (theme.chrome.length - 1), c]));
  ctx.strokeStyle = theme.chromeEdge;
  ctx.lineWidth = 0.8;
  ctx.fillRect(-2.5, -9, 5, 18);
  ctx.strokeRect(-2.5, -9, 5, 18);
  ctx.beginPath();
  ctx.arc(0, -9, 5, 0, TAU);
  ctx.arc(0, 9, 5, 0, TAU);
  ctx.fill();
  ctx.stroke();
  // Bevel highlight on the handle.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-1.4, -8);
  ctx.lineTo(-1.4, 8);
  ctx.stroke();
  ctx.restore();
  // Pulsing glint (small white star).
  const p = 0.5 + 0.5 * Math.sin(elapsed * 4);
  const s = 1 + 3 * p;
  ctx.save();
  ctx.translate(w.x - 3, w.y - 4);
  ctx.globalAlpha = 0.4 + 0.6 * p;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -s); ctx.lineTo(s * 0.25, -s * 0.25); ctx.lineTo(s, 0); ctx.lineTo(s * 0.25, s * 0.25);
  ctx.lineTo(0, s); ctx.lineTo(-s * 0.25, s * 0.25); ctx.lineTo(-s, 0); ctx.lineTo(-s * 0.25, -s * 0.25);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawHelicopter(ctx, hc, elapsed = 0) {
  const sc = hc.scale ?? 1;
  // Larger and fainter shadow the higher the helicopter is (scale shrinks as it descends to drop the car).
  groundShadow(ctx, hc.x, hc.y, 26 * sc, 14 * sc, 10 * sc, Math.min(1, sc / 1.2));
  ctx.save();
  ctx.translate(hc.x, hc.y);
  ctx.scale(sc, sc);
  const body = addStops(ctx.createLinearGradient(-10, -9, 10, 9), theme.heliBody.map((c, i) => [i / (theme.heliBody.length - 1), c]));
  ctx.fillStyle = body;
  ctx.fillRect(-30, -2, 16, 4); // tail boom
  ctx.fillRect(-32, -4, 3, 8); // tail fin
  ctx.fillStyle = theme.helicopter;
  ctx.fillRect(-4, -12, 8, 1.5); // skids
  ctx.fillRect(-4, 10.5, 8, 1.5);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 0, 16, 9, 0, 0, TAU);
  ctx.fill();
  // Glass canopy with reflection.
  ctx.fillStyle = theme.heliGlass;
  ctx.beginPath();
  ctx.ellipse(8, 0, 6, 5, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = theme.carGlassShine;
  ctx.beginPath();
  ctx.ellipse(7, -2, 3, 1.2, -0.4, 0, TAU);
  ctx.fill();
  // Rotor: translucent blurred disc plus two faint blades.
  ctx.rotate(elapsed * 25);
  ctx.fillStyle = 'rgba(230,230,230,0.18)';
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(224,224,224,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-26, 0);
  ctx.lineTo(26, 0);
  ctx.moveTo(0, -26);
  ctx.lineTo(0, 26);
  ctx.stroke();
  ctx.fillStyle = theme.heliBody[1];
  ctx.beginPath();
  ctx.arc(0, 0, 2, 0, TAU);
  ctx.fill();
  ctx.restore();
}
