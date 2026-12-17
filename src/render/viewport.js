// Logical resolution fixed by the Rendering answer: 960x720 (4:3). Circuits
// supply their own width/height (currently 1280x720, see src/circuits/schema.js),
// which the renderer uses when provided. OPEN: that 16:9 vs 4:3 mismatch needs a
// project decision; it is not settled here.
export const WORLD_WIDTH = 960;
export const WORLD_HEIGHT = 720;

/** Largest scale that fits the world in the window, centred (letterbox). */
export function computeViewport(winW, winH, worldW = WORLD_WIDTH, worldH = WORLD_HEIGHT) {
  if (!(winW > 0) || !(winH > 0) || !(worldW > 0) || !(worldH > 0)) {
    return { scale: 0, offsetX: 0, offsetY: 0 };
  }
  const scale = Math.min(winW / worldW, winH / worldH);
  return {
    scale,
    offsetX: (winW - worldW * scale) / 2,
    offsetY: (winH - worldH * scale) / 2,
  };
}
