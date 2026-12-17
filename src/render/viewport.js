export const WORLD_WIDTH = 1280;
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
