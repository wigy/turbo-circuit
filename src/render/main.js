import { createRenderer } from './renderer.js';

// Placeholder circuit until the Circuits module supplies real data.
const demo = {
  width: 960, height: 720,
  track: {
    outline: [{ x: 120, y: 120 }, { x: 840, y: 120 }, { x: 840, y: 600 }, { x: 120, y: 600 }],
    infield: [{ x: 280, y: 260 }, { x: 680, y: 260 }, { x: 680, y: 460 }, { x: 280, y: 460 }],
  },
  walls: [{ points: [{ x: 120, y: 120 }, { x: 840, y: 120 }, { x: 840, y: 600 }, { x: 120, y: 600 }], closed: true }],
  bridges: [{ x: 480, y: 360, width: 120, height: 60, angle: 0 }],
  gate: { x1: 480, y1: 260, x2: 480, y2: 460 },
  startLine: { x1: 300, y1: 120, x2: 300, y2: 260 },
};

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);
window.addEventListener('resize', () => renderer.resize());
function loop() {
  renderer.draw({ circuit: demo, gate: { open: Math.floor(Date.now() / 3000) % 2 === 1 } });
  requestAnimationFrame(loop);
}
loop();
