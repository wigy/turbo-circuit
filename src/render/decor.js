import { theme } from './theme.js';
import { getPattern } from './textures.js';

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
  // Textured grass (flat colour when no canvas), then alternating light and dark mowing stripes.
  ctx.fillStyle = getPattern(ctx, 'grass');
  ctx.fillRect(0, 0, w, h);
  for (const s of layout.stripes) {
    ctx.fillStyle = s.alt ? theme.grassStripeDark : theme.grassStripeLight;
    ctx.fillRect(s.x, 0, s.w, h);
  }
  // Soft round speckles instead of hard tufts.
  ctx.fillStyle = theme.grassTuft;
  ctx.beginPath();
  for (const t of layout.tufts) {
    ctx.moveTo(t.x + t.size * 0.5, t.y);
    ctx.arc(t.x, t.y, t.size * 0.5, 0, Math.PI * 2);
  }
  ctx.fill();
  // Gentle vignette for depth.
  if (ctx.createRadialGradient) {
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.hypot(w, h) / 2);
    if (g && g.addColorStop) {
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.6, 'rgba(0,0,0,0.04)');
      g.addColorStop(1, theme.grassVignette);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
  }
}

const cache = new Map();

function offscreen(w, h) {
  try {
    if (typeof document === 'undefined' || !document.createElement) return null;
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c.getContext && c.getContext('2d') ? c : null;
  } catch {
    // Browser-only drawing helper: no server to report to; fall back to the plain fill.
    return null;
  }
}

/** Pixel scale of the current transform (window scale x devicePixelRatio), clamped and rounded to 0.25. */
export function pixelScale(ctx) {
  const m = typeof ctx.getTransform === 'function' ? ctx.getTransform() : null;
  const s = m && m.a > 0 ? m.a : 1;
  return Math.min(4, Math.max(1, Math.ceil(s * 4) / 4));
}

/**
 * Draws the grass background. layout.key (circuit id) names the cached offscreen layer, made at the pixel scale.
 * paintStatic(ctx) optionally paints the static scene (track, walls, bridges, start line) into the same cached
 * layer, so a frame costs one drawImage; without canvas support it is called on ctx directly.
 */
export function drawBackground(ctx, w, h, layout, paintStatic) {
  if (!layout) {
    ctx.fillStyle = theme.grass;
    ctx.fillRect(0, 0, w, h);
    if (paintStatic) paintStatic(ctx);
    return;
  }
  const scale = pixelScale(ctx);
  const key = `${layout.key ?? ''}:${w}x${h}`;
  let entry = cache.get(key);
  if (!entry || entry.scale !== scale) {
    const layer = offscreen(w * scale, h * scale);
    if (layer) {
      const lctx = layer.getContext('2d');
      lctx.scale(scale, scale);
      paintLayout(lctx, w, h, layout);
      if (paintStatic) paintStatic(lctx);
    }
    entry = { layer, scale };
    cache.set(key, entry);
  }
  if (entry.layer) ctx.drawImage(entry.layer, 0, 0, w, h);
  else {
    ctx.fillStyle = theme.grass;
    ctx.fillRect(0, 0, w, h);
    if (paintStatic) paintStatic(ctx);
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
