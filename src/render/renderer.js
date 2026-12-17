import { computeViewport, WORLD_WIDTH, WORLD_HEIGHT } from './viewport.js';
import { theme } from './theme.js';
import * as scene from './scene.js';

/**
 * frame = { circuit: {width?, height?, surfaces, walls, bridges, gate, startLine}, gate: {open} }
 * The renderer only reads the frame. draw(frame, drawEntities) calls the optional
 * drawEntities(ctx) inside the world transform, after the static scene, so cars and
 * other dynamic entities share the same viewport.
 */
export function createRenderer(canvas, deps = {}) {
  const s = deps.scene || scene;
  const ctx = canvas.getContext('2d');
  let vp = { scale: 1, offsetX: 0, offsetY: 0 };
  let world = { w: WORLD_WIDTH, h: WORLD_HEIGHT };

  function resize() {
    const win = deps.window || (typeof window !== 'undefined' ? window : {});
    const cssW = win.innerWidth || 0;
    const cssH = win.innerHeight || 0;
    const dpr = win.devicePixelRatio || 1;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    if (canvas.style) {
      canvas.style.width = cssW + 'px';
      canvas.style.height = cssH + 'px';
    }
    const v = computeViewport(canvas.width, canvas.height, world.w, world.h);
    vp = v;
  }

  function draw(frame, drawEntities) {
    const c = frame.circuit || {};
    if (c.width > 0 && c.height > 0 && (c.width !== world.w || c.height !== world.h)) {
      world = { w: c.width, h: c.height };
      vp = computeViewport(canvas.width, canvas.height, world.w, world.h);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(vp.offsetX, vp.offsetY);
    ctx.scale(vp.scale, vp.scale);
    ctx.fillStyle = theme.grass;
    ctx.fillRect(0, 0, world.w, world.h);
    s.drawTrack(ctx, c.surfaces);
    s.drawWalls(ctx, c.walls);
    s.drawBridges(ctx, c.bridges);
    s.drawStartLine(ctx, c.startLine);
    s.drawGate(ctx, c.gate, !!(frame.gate && frame.gate.open));
    if (drawEntities) drawEntities(ctx);
    ctx.restore();
  }

  resize();
  return { resize, draw };
}
