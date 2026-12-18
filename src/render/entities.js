import { theme } from './theme.js';

const CAR_W = 26;
const CAR_H = 14;
const FALL_DURATION = 1;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

/** elapsed (seconds) drives all animation; entities are never modified. */
export function drawCar(ctx, car, elapsed = 0) {
  if (car.hidden) return; // carried by a helicopter
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle || 0);
  if (car.state === 'destroyed') {
    const pulse = 1 + 0.15 * Math.sin(elapsed * 20);
    ctx.fillStyle = '#ff7a00';
    ctx.beginPath();
    ctx.arc(0, 0, 16 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe14d';
    ctx.beginPath();
    ctx.arc(0, 0, 9 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  if (car.state === 'falling') {
    // Progress from the fall start time (seconds of race.elapsed) over FALL_DURATION.
    const p = Math.min(1, Math.max(0, (elapsed - (car.fallStart ?? elapsed)) / FALL_DURATION));
    const k = 1 - 0.8 * p;
    ctx.globalAlpha = 1 - p;
    ctx.scale(k, k);
  }
  ctx.fillStyle = car.color || theme.computerColors[0];
  roundRect(ctx, -CAR_W / 2, -CAR_H / 2, CAR_W, CAR_H, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillRect(CAR_W / 6, -CAR_H / 2 + 2, CAR_W / 5, CAR_H - 4);
  if (car.isHuman) {
    ctx.rotate(-(car.angle || 0));
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`P${(car.playerIndex || 0) + 1}`, 0, -14);
  }
  if (car.state === 'outOfControl') {
    ctx.rotate(elapsed * 10);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 1.5);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawOil(ctx, h) {
  ctx.fillStyle = theme.oil;
  ctx.beginPath();
  ctx.ellipse(h.x, h.y, h.radius, h.radius * 0.75, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = theme.oilSheen;
  ctx.beginPath();
  ctx.ellipse(h.x - h.radius * 0.25, h.y - h.radius * 0.2, h.radius * 0.4, h.radius * 0.2, -0.5, 0, Math.PI * 2);
  ctx.fill();
}

export function drawTornado(ctx, h, elapsed = 0) {
  ctx.save();
  ctx.translate(h.x, h.y);
  ctx.rotate(elapsed * 6);
  ctx.strokeStyle = theme.tornado;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const a = t * Math.PI * 6;
    const r = t * h.radius;
    if (i === 0) ctx.moveTo(0, 0);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.stroke();
  ctx.restore();
}

export function drawHazard(ctx, h, elapsed = 0) {
  if (h.type === 'oil') drawOil(ctx, h);
  else if (h.type === 'tornado') drawTornado(ctx, h, elapsed);
}

export function drawWrench(ctx, w) {
  ctx.save();
  ctx.translate(w.x, w.y);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = theme.wrench;
  ctx.fillRect(-2.5, -9, 5, 18);
  ctx.beginPath();
  ctx.arc(0, -9, 5, 0, Math.PI * 2);
  ctx.arc(0, 9, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawHelicopter(ctx, hc, elapsed = 0) {
  ctx.save();
  ctx.translate(hc.x, hc.y);
  ctx.fillStyle = theme.helicopter;
  ctx.beginPath();
  ctx.ellipse(0, 0, 16, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-30, -2, 16, 4); // tail
  ctx.rotate(elapsed * 25);
  ctx.strokeStyle = theme.rotor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-26, 0);
  ctx.lineTo(26, 0);
  ctx.moveTo(0, -26);
  ctx.lineTo(0, 26);
  ctx.stroke();
  ctx.restore();
}
