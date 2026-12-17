import { createRenderer } from './renderer.js';

// Placeholder circuit until the Circuits module supplies real data.
const P = (x, y) => ({ x, y });
const ring = [P(160, 120), P(1120, 120), P(1120, 600), P(160, 600)];
const demo = {
  width: 1280, height: 720,
  surfaces: [
    { type: 'asphalt', polygon: ring },
    { type: 'grass', polygon: [P(360, 260), P(920, 260), P(920, 460), P(360, 460)] },
  ],
  walls: [{ points: ring, closed: true }],
  bridges: [{ points: [P(540, 360), P(740, 360)], width: 70 }],
  gate: { a: P(640, 260), b: P(640, 460), shortcut: { a: P(640, 260), b: P(640, 460) } },
  startLine: { a: P(400, 120), b: P(400, 260), direction: 0 },
};

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);
window.addEventListener('resize', () => renderer.resize());
function loop() {
  renderer.draw({ circuit: demo, gate: { open: Math.floor(Date.now() / 3000) % 2 === 1 } });
  requestAnimationFrame(loop);
}
loop();
