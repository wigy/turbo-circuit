import { buildHudModel } from './hudModel.js';
import { theme, palette } from './theme.js';

/** Draws the HUD in world space from the frame. Reads only. */
export function drawHud(ctx, frame, world = { w: 960, h: 720 }) {
  const m = buildHudModel(frame);
  ctx.save();
  ctx.font = 'bold 16px sans-serif';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'center';
  ctx.fillStyle = theme.hudText;
  ctx.fillText(m.title.text, world.w / 2, m.title.y);
  ctx.textAlign = 'left';
  for (const p of m.panels) {
    ctx.fillStyle = palette.panel;
    ctx.fillRect(p.x - 4, p.y + 20, 288, 24);
    if (p.highlight) {
      ctx.strokeStyle = theme.hudHighlight;
      ctx.lineWidth = 3;
      ctx.strokeRect(p.x - 4, p.y + 20, 288, 24);
    }
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, p.y + 24);
  }
  ctx.textAlign = 'right';
  for (const s of m.standings) {
    ctx.fillStyle = s.color;
    ctx.fillText(s.text, world.w + s.x, s.y + 40);
  }
  ctx.restore();
}
