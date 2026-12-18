import { computeViewport, WORLD_WIDTH, WORLD_HEIGHT } from './viewport.js';
import { drawBackground, layoutFor } from './decor.js';
import * as scene from './scene.js';
import * as entities from './entities.js';
import { drawHud } from './hud.js';

/**
 * frame = { circuit, gate: {open}, cars, hazards, wrenches, helicopters, race, lap, position }
 * (see frameFromRace). The renderer only reads the frame. Cars, hazards, wrenches,
 * helicopters and the HUD are all drawn from the frame. The optional
 * drawEntities(ctx) callback is an extra hook for custom drawing right after the
 * static scene; it must not draw anything the frame already contains.
 */
export function createRenderer(canvas, deps = {}) {
  const s = deps.scene || scene;
  const e = deps.entities || entities;
  const hud = deps.hud || drawHud;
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
    // The static scene is composed once into the cached per-circuit, per-scale layer.
    drawBackground(ctx, world.w, world.h, layoutFor(c.id, world.w, world.h), (lctx) => {
      s.drawTrack(lctx, c.surfaces);
      s.drawWalls(lctx, c.walls);
      s.drawBridges(lctx, c.bridges);
      s.drawStartLine(lctx, c.startLine);
    });
    s.drawGate(ctx, c.gate, !!(frame.gate && frame.gate.open), frame.time || 0);
    if (drawEntities) drawEntities(ctx);
    const t = (frame.race && frame.race.elapsed) || 0;
    for (const h of frame.hazards || []) if (h.type === 'oil') e.drawOil(ctx, h, t);
    if (Array.isArray(frame.wrenches)) for (const w of frame.wrenches) e.drawWrench(ctx, w, t);
    for (const h of frame.hazards || []) if (h.type === 'tornado') e.drawTornado(ctx, h, t);
    for (const car of frame.cars || []) e.drawCar(ctx, car, t);
    const helis = frame.helicopters || [];
    if (helis.length) {
      // Clip to the logical screen so helicopters never show in the letterbox bars.
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, world.w, world.h);
      ctx.clip();
      for (const hc of helis) e.drawHelicopter(ctx, hc, t);
      ctx.restore();
    }
    if (frame.cars || frame.race) hud(ctx, frame, world);
    ctx.restore();
  }

  resize();
  return { resize, draw };
}
