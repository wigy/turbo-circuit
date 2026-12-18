import { theme } from './theme.js';

/** Small deterministic PRNG (mulberry32). seed: number or string. Returns () => [0,1). */
export function makeRng(seed) {
  let h = 1779033703;
  const str = String(seed ?? '');
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pure layout: mowing stripes (vertical bands) and tufts, all inside 0..w x 0..h. */
export function grassLayout(rng, w, h) {
  const stripeW = theme.grassStripeWidth;
  const stripes = [];
  for (let x = 0, i = 0; x < w; x += stripeW, i++) {
    stripes.push({ x, w: Math.min(stripeW, w - x), alt: i % 2 === 1 });
  }
  const tufts = [];
  for (let i = 0; i < theme.grassTuftCount; i++) {
    tufts.push({ x: rng() * w, y: 2 + rng() * Math.max(0, h - 4), size: 2 + rng() * 3 });
  }
  return { stripes, tufts };
}

function paintLayout(ctx, w, h, layout) {
  ctx.fillStyle = theme.grassStripeA;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = theme.grassStripeB;
  for (const s of layout.stripes) if (s.alt) ctx.fillRect(s.x, 0, s.w, h);
  ctx.strokeStyle = theme.grassTuft;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const t of layout.tufts) {
    ctx.moveTo(t.x - t.size, t.y);
    ctx.lineTo(t.x, t.y - t.size);
    ctx.lineTo(t.x + t.size, t.y);
  }
  ctx.stroke();
}

const cache = new Map();

function offscreen(w, h) {
  try {
    if (typeof document === 'undefined' || !document.createElement) return null;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c.getContext && c.getContext('2d') ? c : null;
  } catch {
    // Browser-only drawing helper: no server to report to; fall back to the plain fill.
    return null;
  }
}

/** Draws the grass background. layout.key (circuit id) names the cached offscreen layer. */
export function drawBackground(ctx, w, h, layout) {
  if (!layout) {
    ctx.fillStyle = theme.grass;
    ctx.fillRect(0, 0, w, h);
    return;
  }
  const key = `${layout.key ?? ''}:${w}x${h}`;
  let layer = cache.get(key);
  if (layer === undefined) {
    layer = offscreen(w, h);
    if (layer) paintLayout(layer.getContext('2d'), w, h, layout);
    cache.set(key, layer);
  }
  if (layer) ctx.drawImage(layer, 0, 0);
  else {
    ctx.fillStyle = theme.grass;
    ctx.fillRect(0, 0, w, h);
  }
}

/** Layout for a circuit id and world size; memoised so frames reuse the same object. */
const layouts = new Map();
export function layoutFor(id, w, h) {
  const key = `${id ?? ''}:${w}x${h}`;
  let l = layouts.get(key);
  if (!l) {
    l = { ...grassLayout(makeRng(id ?? 'default'), w, h), key: id ?? '' };
    layouts.set(key, l);
  }
  return l;
}
