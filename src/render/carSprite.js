import { pixelScale } from './decor.js';
import { theme } from './theme.js';

export const CAR_W = 26;
export const CAR_H = 14;

function rr(ctx, x, y, w, h, r) {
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

function grad(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  if (g && g.addColorStop) stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}

/** Top-down sports car, 26x14 logical px, centred at the origin, facing +x. Light from the top-left. */
export function paintCar(ctx, color) {
  const hw = CAR_W / 2;
  const hh = CAR_H / 2;
  ctx.save();
  // Tyres at the four corners.
  ctx.fillStyle = theme.carTyre;
  for (const [x, y] of [[-8.5, -hh - 0.5], [5.5, -hh - 0.5], [-8.5, hh - 2], [5.5, hh - 2]]) {
    rr(ctx, x, y, 6, 2.5, 1);
    ctx.fill();
  }
  // Paint: the team colour with a lighter top-left and a darker bottom edge.
  rr(ctx, -hw, -hh + 1, CAR_W, CAR_H - 2, 5);
  ctx.fillStyle = color;
  ctx.fill();
  rr(ctx, -hw, -hh + 1, CAR_W, CAR_H - 2, 5);
  ctx.fillStyle = grad(ctx, -hw, -hh, hw * 0.6, hh, [[0, 'rgba(255,255,255,0.45)'], [0.5, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,0.45)']]);
  ctx.fill();
  // Mirrors.
  ctx.fillStyle = color;
  ctx.fillRect(2, -hh, 2, 1.5);
  ctx.fillRect(2, hh - 1.5, 2, 1.5);
  // Windscreen and rear window.
  ctx.fillStyle = theme.carGlass;
  ctx.beginPath();
  ctx.moveTo(1, -4.5); ctx.lineTo(5.5, -3.5); ctx.lineTo(5.5, 3.5); ctx.lineTo(1, 4.5);
  ctx.closePath();
  ctx.fill();
  rr(ctx, -7.5, -3.6, 3.5, 7.2, 1);
  ctx.fill();
  // Reflection streak.
  ctx.strokeStyle = theme.carGlassShine;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(2, -3.6); ctx.lineTo(4.6, -2.4);
  ctx.stroke();
  // Headlights and tail lights.
  ctx.fillStyle = theme.carHeadlight;
  ctx.beginPath();
  ctx.arc(hw - 1.5, -3.8, 1.3, 0, Math.PI * 2);
  ctx.arc(hw - 1.5, 3.8, 1.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = theme.carTailLight;
  ctx.fillRect(-hw + 0.2, -4.8, 1.4, 2);
  ctx.fillRect(-hw + 0.2, 2.8, 1.4, 2);
  // Clear-coat specular highlight.
  ctx.fillStyle = grad(ctx, -4, -hh + 1.5, 4, -hh + 3.5, [[0, 'rgba(255,255,255,0)'], [0.5, theme.carClearCoat], [1, 'rgba(255,255,255,0)']]);
  ctx.fillRect(-6, -hh + 1.5, 12, 1.4);
  ctx.restore();
}

const cache = new Map();

/** Offscreen sprite of the car (padded 2px), cached by colour and rounded scale; null without canvas. */
export function getCarSprite(color, scale = 1) {
  const s = Math.round(scale * 4) / 4;
  const key = `${color}@${s}`;
  if (typeof document === 'undefined') return null;
  if (cache.has(key)) return cache.get(key);
  let sprite = null;
  try {
    {
      const c = document.createElement('canvas');
      c.width = Math.ceil((CAR_W + 4) * s);
      c.height = Math.ceil((CAR_H + 4) * s);
      const cx = c.getContext && c.getContext('2d');
      if (cx) {
        cx.scale(s, s);
        cx.translate((CAR_W + 4) / 2, (CAR_H + 4) / 2);
        paintCar(cx, color);
        sprite = c;
      }
    }
  } catch {
    // Browser-only drawing helper: no server to report to; fall back to the vector path.
    sprite = null;
  }
  cache.set(key, sprite);
  return sprite;
}

/** Draws the car at the origin (rotation is the caller's): sprite if possible, else the vector path. */
export function drawCarBody(ctx, color) {
  const sprite = getCarSprite(color, pixelScale(ctx));
  if (sprite) ctx.drawImage(sprite, -(CAR_W + 4) / 2, -(CAR_H + 4) / 2, CAR_W + 4, CAR_H + 4);
  else paintCar(ctx, color);
}
