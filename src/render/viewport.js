// NOTE: the Rendering answer fixed a 960x720 (4:3) logical canvas, but the
// Circuits module's circuits use a 1280x720 field and the spec says to use the
// circuit's own size. Default stays 1280x720; to be raised with the project
// since the HUD and menus will rely on the logical resolution.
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
