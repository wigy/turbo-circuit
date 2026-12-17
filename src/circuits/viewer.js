/**
 * Track viewer: draws a circuit definition with toggleable layers.
 * Plain browser JS, no build step. Open circuits.html from any static server.
 */
import { CIRCUITS, SUPER_SPEEDWAY } from './index.js';

/** All nine circuits in menu order, the bonus last. */
export const ALL_CIRCUITS = [...CIRCUITS, SUPER_SPEEDWAY];

/** Select label for the circuit at `index` of ALL_CIRCUITS. */
export const circuitLabel = (c, index) => (c === SUPER_SPEEDWAY ? `Bonus: ${c.name}` : `${index + 1}. ${c.name}`);

export const LAYERS = [
  ['surfaces', 'Surfaces'],
  ['walls', 'Walls'],
  ['bridges', 'Bridges'],
  ['startLine', 'Start line'],
  ['grid', 'Grid slots'],
  ['checkpoints', 'Checkpoints'],
  ['gate', 'Gate and shortcut'],
  ['racingLine', 'Racing line'],
  ['zones', 'Obstacle zones'],
  ['wrenches', 'Wrench spawns'],
];

const SURFACE_COLOURS = { grass: '#3f8f3f', asphalt: '#55595f', sand: '#dcc27a', gravel: '#9a9a9a' };
const ZONE_COLOURS = { oil: 'rgba(20, 0, 40, 0.5)', tornado: 'rgba(0, 190, 255, 0.4)' };

function path(ctx, points, closed = false) {
  ctx.beginPath();
  points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  if (closed) ctx.closePath();
}

function line(ctx, a, b) {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

function label(ctx, text, p, colour = '#fff') {
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#000';
  ctx.strokeText(text, p.x, p.y);
  ctx.fillStyle = colour;
  ctx.fillText(text, p.x, p.y);
}

function arrow(ctx, p, angle, size) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(size, 0);
  ctx.lineTo(-size * 0.7, size * 0.6);
  ctx.lineTo(-size * 0.7, -size * 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {import('./schema.js').Circuit} c
 * @param {Record<string, boolean>} layers
 */
export function drawCircuit(ctx, c, layers) {
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.fillStyle = SURFACE_COLOURS.grass;
  ctx.fillRect(0, 0, c.width, c.height);

  if (layers.surfaces) {
    for (const s of c.surfaces) {
      path(ctx, s.polygon, true);
      ctx.fillStyle = SURFACE_COLOURS[s.type] ?? '#f0f';
      ctx.fill();
      // A hairline of the same colour hides seams between adjoining polygons.
      ctx.lineWidth = 1;
      ctx.strokeStyle = ctx.fillStyle;
      ctx.stroke();
    }
  }

  if (layers.bridges) {
    for (const b of c.bridges) {
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'round';
      path(ctx, b.points);
      ctx.lineWidth = b.width + 6;
      ctx.strokeStyle = '#2b2b2b';
      ctx.stroke();
      ctx.lineWidth = b.width;
      ctx.strokeStyle = '#8c7a62';
      ctx.stroke();
      // Fall-off edges: the side edges of the bridge band.
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#ffb000';
      ctx.setLineDash([8, 6]);
      for (const side of [-1, 1]) {
        const a = b.points[0];
        const z = b.points[b.points.length - 1];
        const len = Math.hypot(z.x - a.x, z.y - a.y) || 1;
        const nx = (-(z.y - a.y) / len) * side * (b.width / 2);
        const ny = ((z.x - a.x) / len) * side * (b.width / 2);
        line(ctx, { x: a.x + nx, y: a.y + ny }, { x: z.x + nx, y: z.y + ny });
      }
      ctx.setLineDash([]);
    }
  }

  if (layers.walls) {
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#f4f4f4';
    for (const w of c.walls) {
      path(ctx, w.points, w.closed);
      ctx.stroke();
    }
  }

  if (layers.zones) {
    for (const z of c.obstacleZones) {
      path(ctx, z.polygon, true);
      ctx.fillStyle = ZONE_COLOURS[z.kinds[z.kinds.length - 1]] ?? 'rgba(255, 0, 255, 0.4)';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = z.kinds.includes('tornado') ? '#00bfff' : '#b070ff';
      ctx.stroke();
    }
  }

  if (layers.startLine) {
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#fff';
    line(ctx, c.startLine.a, c.startLine.b);
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#111';
    ctx.setLineDash([6, 6]);
    line(ctx, c.startLine.a, c.startLine.b);
    ctx.setLineDash([]);
  }

  if (layers.grid) {
    c.grid.forEach((g, i) => {
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(g.heading);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.fillRect(-14, -8, 28, 16);
      ctx.strokeRect(-14, -8, 28, 16);
      ctx.restore();
      label(ctx, String(i + 1), g, '#fff');
    });
  }

  if (layers.checkpoints) {
    c.checkpoints.forEach((k, i) => {
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#ffe14d';
      line(ctx, k.a, k.b);
      label(ctx, String(i + 1), { x: (k.a.x + k.b.x) / 2, y: (k.a.y + k.b.y) / 2 }, '#ffe14d');
    });
  }

  if (layers.gate) {
    const { shortcut, a, b } = c.gate;
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ff9a3c';
    ctx.setLineDash([10, 8]);
    line(ctx, shortcut.a, shortcut.b);
    ctx.setLineDash([]);
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#ff2020';
    ctx.lineCap = 'round';
    line(ctx, a, b);
    ctx.lineCap = 'butt';
  }

  if (layers.racingLine) {
    const pts = c.racingLine;
    path(ctx, pts, true);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(0, 230, 255, 0.8)';
    ctx.stroke();
    pts.forEach((p, i) => {
      const next = pts[(i + 1) % pts.length];
      ctx.fillStyle = `hsl(${Math.round(p.speed * 120)}, 90%, 55%)`; // red = slow, green = fast
      arrow(ctx, p, Math.atan2(next.y - p.y, next.x - p.x), 6);
    });
  }

  if (layers.wrenches) {
    for (const w of c.wrenchSpawns) {
      ctx.beginPath();
      ctx.arc(w.x, w.y, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd400';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#7a5c00';
      ctx.stroke();
    }
  }
}

function start() {
  const canvas = document.getElementById('view');
  const ctx = canvas.getContext('2d');
  const select = document.getElementById('circuit');
  const layerBox = document.getElementById('layers');
  const layers = Object.fromEntries(LAYERS.map(([key]) => [key, true]));

  ALL_CIRCUITS.forEach((c, i) => select.add(new Option(circuitLabel(c, i), String(i))));

  const redraw = () => drawCircuit(ctx, ALL_CIRCUITS[Number(select.value)], layers);
  for (const [key, text] of LAYERS) {
    const label = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = true;
    box.addEventListener('change', () => {
      layers[key] = box.checked;
      redraw();
    });
    label.append(box, ` ${text}`);
    layerBox.append(label);
  }
  select.addEventListener('change', () => {
    location.hash = ALL_CIRCUITS[Number(select.value)].id;
    redraw();
  });
  const fromHash = ALL_CIRCUITS.findIndex((c) => c.id === location.hash.slice(1));
  if (fromHash >= 0) select.value = String(fromHash);
  redraw();
}

if (typeof document !== 'undefined' && document.getElementById('view')) start();
