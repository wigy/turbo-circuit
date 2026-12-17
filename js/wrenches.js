// Wrench pickups on the track. Pure logic, no DOM/canvas dependency.
import { addWrench } from './upgrades.js';

export const WRENCHES_PER_RACE = 4;
export const PICKUP_RADIUS = 14;

/**
 * Place `count` wrenches evenly by path length along a closed loop of points.
 * @param {{x:number,y:number}[]} centerline
 * @param {number} count
 * @returns {{x:number,y:number,taken:boolean}[]}
 */
export function placeWrenches(centerline, count = WRENCHES_PER_RACE) {
  if (!Array.isArray(centerline) || centerline.length < 2) throw new Error('centerline needs at least 2 points');
  const n = centerline.length;
  const segs = [];
  let total = 0;
  for (let i = 0; i < n; i++) {
    const a = centerline[i];
    const b = centerline[(i + 1) % n];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    segs.push({ a, b, len, start: total });
    total += len;
  }
  const out = [];
  for (let k = 0; k < count; k++) {
    const d = (total * k) / count;
    const s = segs.find((g) => d < g.start + g.len) || segs[segs.length - 1];
    const t = s.len === 0 ? 0 : (d - s.start) / s.len;
    out.push({ x: s.a.x + (s.b.x - s.a.x) * t, y: s.a.y + (s.b.y - s.a.y) * t, taken: false });
  }
  return out;
}

/**
 * Human cars that are not destroyed collect untaken wrenches within `radius`.
 * Cars: { kind: 'human', playerIndex, x, y, state? }.
 * @returns {{wrench: object, playerIndex: number}[]}
 */
export function collectWrenches(wrenches, cars, radius, upgradeState) {
  const collected = [];
  for (const w of wrenches) {
    if (w.taken) continue;
    for (const car of cars) {
      if (car.kind !== 'human' || car.state === 'destroyed') continue;
      if (Math.hypot(car.x - w.x, car.y - w.y) <= radius) {
        w.taken = true;
        addWrench(upgradeState, car.playerIndex);
        collected.push({ wrench: w, playerIndex: car.playerIndex });
        break;
      }
    }
  }
  return collected;
}

/** HUD text for one player's wrench count. */
export function wrenchHudText(upgradeState, playerIndex) {
  return `Wrenches: ${upgradeState.players[playerIndex].wrenches}`;
}

/** Draw untaken wrenches as small grey wrench shapes on a 2D canvas context. */
export function drawWrenches(ctx, wrenches) {
  ctx.save();
  ctx.fillStyle = '#9aa0a6';
  ctx.strokeStyle = '#5f6368';
  ctx.lineWidth = 1;
  for (const w of wrenches) {
    if (w.taken) continue;
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.rotate(-Math.PI / 4);
    ctx.fillRect(-7, -1.5, 14, 3); // handle
    ctx.beginPath();
    ctx.arc(-7, 0, 3.5, 0, Math.PI * 2); // head
    ctx.fill();
    ctx.stroke();
    ctx.clearRect(-11, -1, 3, 2); // jaw notch
    ctx.restore();
  }
  ctx.restore();
}
