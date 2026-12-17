// Helicopter recovery animation. helicopterPose is pure; drawRecovery draws
// with canvas shapes only (no assets). Logical canvas is 960x720.
import { RECOVERY, isRecovering } from './recovery.js';

export const SCREEN = Object.freeze({ W: 960, H: 720 });
export const ROTOR_SPEED = 20; // rad/s
const OFF = 80; // how far outside the screen the helicopter starts
const FLY_AWAY_FRACTION = 0.4; // last part of the drop phase

const easeInOut = (u) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
const clamp01 = (u) => Math.max(0, Math.min(1, u));

// Point just outside the screen edge nearest to p.
function edgePoint(p, scr = SCREEN) {
  const d = [p.x, scr.W - p.x, p.y, scr.H - p.y];
  const m = Math.min(...d);
  if (m === d[0]) return { x: -OFF, y: p.y };
  if (m === d[1]) return { x: scr.W + OFF, y: p.y };
  if (m === d[2]) return { x: p.x, y: -OFF };
  return { x: p.x, y: scr.H + OFF };
}

export function helicopterPose(car, t) {
  const r = car.recovery;
  const target = r.target;
  const start = edgePoint(target, r.screen || SCREEN);
  const phase = r.phase;
  const tt = Math.max(0, t);
  const before = phase === 'wait' ? 0
    : phase === 'flyIn' ? RECOVERY.WAIT
    : RECOVERY.WAIT + RECOVERY.FLY_IN;
  const rotorAngle = (before + tt) * ROTOR_SPEED;

  if (phase === 'wait') {
    return { x: start.x, y: start.y, rotorAngle, scale: 1, carAlpha: 0.4, carVisible: true };
  }
  if (phase === 'flyIn') {
    const e = easeInOut(clamp01(tt / RECOVERY.FLY_IN));
    return {
      x: start.x + (target.x - start.x) * e,
      y: start.y + (target.y - start.y) * e,
      rotorAngle, scale: 1.2, carAlpha: 0, carVisible: false,
    };
  }
  const u = clamp01(tt / RECOVERY.DROP);
  const away = clamp01((u - (1 - FLY_AWAY_FRACTION)) / FLY_AWAY_FRACTION);
  const e = easeInOut(away);
  return {
    x: target.x + (start.x - target.x) * e,
    y: target.y + (start.y - target.y) * e,
    rotorAngle, scale: 1.2 - 0.2 * u, carAlpha: u, carVisible: true,
  };
}

function drawCarShape(ctx, x, y, angle, scale, alpha, color) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(angle || 0);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.fillRect(-12, -7, 24, 14);
  ctx.restore();
}

export function drawRecovery(ctx, car, now = 0) {
  if (!isRecovering(car)) return;
  const r = car.recovery;
  const pose = helicopterPose(car, r.t);
  ctx.save();
  // The game never scrolls: keep everything inside the logical screen.
  ctx.beginPath();
  const scr = r.screen || SCREEN;
  ctx.rect(0, 0, scr.W, scr.H);
  ctx.clip();

  if (pose.carVisible) {
    if (r.phase === 'wait') {
      drawCarShape(ctx, car.x, car.y, car.angle, 1, pose.carAlpha, '#888888');
    } else {
      drawCarShape(ctx, r.target.x, r.target.y, r.target.angle, pose.scale, pose.carAlpha, car.color || '#ff3b3b');
    }
  }

  if (r.phase !== 'wait') {
    // Soft ground shadow.
    ctx.save();
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.ellipse(pose.x + 12, pose.y + 16, 22, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Body, tail and rotor.
    ctx.save();
    ctx.translate(pose.x, pose.y);
    ctx.fillStyle = '#2f6fed';
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-46, -3, 30, 6);
    ctx.fillRect(-50, -8, 5, 12);
    ctx.rotate(pose.rotorAngle);
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-34, 0); ctx.lineTo(34, 0);
    ctx.moveTo(0, -34); ctx.lineTo(0, 34);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
