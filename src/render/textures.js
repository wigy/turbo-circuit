import { theme } from './theme.js';
import { makeRng } from './decor.js';

/** Smooth, tileable value noise as a Float32Array(w*h) in 0..1. baseX/baseY = lattice cells of the first octave. */
export function valueNoise(rng, w, h, octaves = 3, baseX = 4, baseY = baseX) {
  const out = new Float32Array(w * h);
  let amp = 1;
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    const cx = Math.max(1, Math.round(baseX * 2 ** o));
    const cy = Math.max(1, Math.round(baseY * 2 ** o));
    const lat = new Float32Array(cx * cy);
    for (let i = 0; i < lat.length; i++) lat[i] = rng();
    for (let y = 0; y < h; y++) {
      const fy = (y / h) * cy;
      const y0 = Math.floor(fy);
      const ty = fy - y0;
      const sy = ty * ty * (3 - 2 * ty);
      const ya = (y0 % cy) * cx;
      const yb = ((y0 + 1) % cy) * cx;
      for (let x = 0; x < w; x++) {
        const fx = (x / w) * cx;
        const x0 = Math.floor(fx);
        const tx = fx - x0;
        const sx = tx * tx * (3 - 2 * tx);
        const xa = x0 % cx;
        const xb = (x0 + 1) % cx;
        const top = lat[ya + xa] + (lat[ya + xb] - lat[ya + xa]) * sx;
        const bot = lat[yb + xa] + (lat[yb + xb] - lat[yb + xa]) * sx;
        out[y * w + x] += (top + (bot - top) * sy) * amp;
      }
    }
    total += amp;
    amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] = Math.min(1, Math.max(0, out[i] / total));
  return out;
}

function offscreen(size) {
  try {
    if (typeof document === 'undefined' || !document.createElement) return null;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    return c.getContext && c.getContext('2d') ? c : null;
  } catch {
    // Browser-only drawing helper: no server to report to; callers fall back to flat colours.
    return null;
  }
}

function rgb(hex) {
  const n = parseInt(String(hex).replace('#', ''), 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);

/** Per-kind pixel function: (fields, i, x, y, size) -> [r,g,b]. Fields are built from the seeded rng. */
const KINDS = {
  grass: {
    base: () => rgb(theme.grassStripeA),
    fields: (rng, s) => ({ soft: valueNoise(rng, s, s, 4, 3), streak: valueNoise(rng, s, s, 2, s / 2, s / 16), fine: valueNoise(rng, s, s, 1, s / 2) }),
    px: (f, i, b) => {
      const v = (f.streak[i] - 0.5) * 46 + (f.soft[i] - 0.5) * 34 + (f.fine[i] - 0.5) * 18 - (f.soft[i] < 0.3 ? 12 : 0);
      return [b[0] + v * 0.5, b[1] + v, b[2] + v * 0.4];
    },
  },
  asphalt: {
    base: () => rgb(theme.surfaces.asphalt),
    fields: (rng, s) => ({ patch: valueNoise(rng, s, s, 2, 2), grain: valueNoise(rng, s, s, 1, s), spec: valueNoise(rng, s, s, 1, s), rubber: valueNoise(rng, s, s, 2, 1, 6) }),
    px: (f, i, b) => {
      let v = (f.patch[i] - 0.5) * 12 + (f.grain[i] - 0.5) * 26;
      if (f.spec[i] > 0.93) v += 34; // aggregate speckle
      if (f.rubber[i] > 0.62) v -= (f.rubber[i] - 0.62) * 60; // tyre-rubber streaks
      return [b[0] + v, b[1] + v, b[2] + v * 1.05];
    },
  },
  sand: {
    base: () => rgb(theme.surfaces.sand),
    fields: (rng, s) => ({ ripple: valueNoise(rng, s, s, 2, 2, 12), grain: valueNoise(rng, s, s, 1, s) }),
    px: (f, i, b, x, y, s) => {
      const v = Math.sin((y / s) * Math.PI * 2 * 10 + f.ripple[i] * 6) * 7 + (f.ripple[i] - 0.5) * 18 + (f.grain[i] - 0.5) * 14;
      return [b[0] + v, b[1] + v * 0.95, b[2] + v * 0.8];
    },
  },
  gravel: {
    base: () => rgb(theme.surfaces.gravel),
    fields: (rng, s) => ({ cell: valueNoise(rng, s, s, 1, s / 5), soft: valueNoise(rng, s, s, 2, 4), grain: valueNoise(rng, s, s, 1, s) }),
    px: (f, i, b, x, y, s) => {
      // Stones: bright upper-left rim and dark lower-right rim of each cluster (light from the top-left).
      const c = f.cell[i];
      const lit = f.cell[(((y + 1) % s) * s) + ((x + 1) % s)];
      const edge = (c - lit) * 220;
      const v = (c - 0.5) * 60 + edge + (f.soft[i] - 0.5) * 16 + (f.grain[i] - 0.5) * 16;
      return [b[0] + v, b[1] + v, b[2] + v];
    },
  },
  concrete: {
    base: () => rgb(theme.textureFlat.concrete),
    fields: (rng, s) => ({ soft: valueNoise(rng, s, s, 3, 3), grain: valueNoise(rng, s, s, 1, s), spec: valueNoise(rng, s, s, 1, s) }),
    px: (f, i, b, x, y, s) => {
      let v = (f.soft[i] - 0.5) * 22 + (f.grain[i] - 0.5) * 20;
      if (f.spec[i] > 0.95) v -= 28;
      if (x % (s / 2) === 0 || y % (s / 2) === 0) v -= 22; // panel seams
      return [b[0] + v, b[1] + v, b[2] + v * 1.03];
    },
  },
  wood: {
    base: () => rgb(theme.bridgeDeck),
    fields: (rng, s) => ({ grain: valueNoise(rng, s, s, 3, 2, s / 2), soft: valueNoise(rng, s, s, 2, 3) }),
    px: (f, i, b, x, y, s) => {
      const plank = Math.floor((y / s) * 8);
      const shade = ((plank * 37) % 11) * 2 - 10;
      let v = (f.grain[i] - 0.5) * 50 + (f.soft[i] - 0.5) * 14 + shade;
      if (Math.floor(y / (s / 8)) !== Math.floor((y - 1) / (s / 8)) && y > 0) v -= 40; // plank gap
      return [b[0] + v, b[1] + v * 0.8, b[2] + v * 0.55];
    },
  },
  steel: {
    base: () => rgb(theme.textureFlat.steel),
    fields: (rng, s) => ({ brush: valueNoise(rng, s, s, 2, s / 2, 2), soft: valueNoise(rng, s, s, 2, 2) }),
    px: (f, i, b, x, y, s) => {
      const v = (f.brush[i] - 0.5) * 30 + (f.soft[i] - 0.5) * 24 + Math.cos((y / s) * Math.PI * 2) * 14;
      return [b[0] + v, b[1] + v, b[2] + v * 1.08];
    },
  },
};

export const TEXTURE_KINDS = Object.keys(KINDS);

/** Paints a size x size tileable texture of one kind; returns the offscreen canvas, or null without canvas support / for an unknown kind. */
export function makeTexture(kind, size = theme.textureSize, seed = kind) {
  const spec = KINDS[kind];
  if (!spec) return null;
  const canvas = offscreen(size);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx.createImageData || !ctx.putImageData) return null;
  const rng = makeRng(`${seed}:${kind}`);
  const fields = spec.fields(rng, size);
  const base = spec.base();
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const [r, g, b] = spec.px(fields, i, base, x, y, size);
      const o = i * 4;
      img.data[o] = clamp(r);
      img.data[o + 1] = clamp(g);
      img.data[o + 2] = clamp(b);
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

const patterns = new Map();

function flat(kind) {
  return theme.textureFlat[kind] || theme.surfaces[kind] || theme.track;
}

/** A CanvasPattern for the kind, built once per kind and seed. Falls back to the flat colour string. */
export function getPattern(ctx, kind, seed = theme.textureSeeds[kind] ?? kind) {
  if (!ctx || typeof ctx.createPattern !== 'function') return flat(kind);
  const key = `${kind}:${seed}`;
  if (patterns.has(key)) return patterns.get(key);
  const tex = makeTexture(kind, theme.textureSize, seed);
  const pat = tex ? ctx.createPattern(tex, 'repeat') : null;
  const result = pat || flat(kind);
  // Only cache real patterns: a missing canvas may be a temporary state.
  if (pat) patterns.set(key, pat);
  return result;
}
