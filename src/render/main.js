import { createRenderer } from './renderer.js';
import { CIRCUITS } from '../circuits/index.js';

const circuit = CIRCUITS[0];

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);
window.addEventListener('resize', () => renderer.resize());
function loop() {
  // TEMPORARY demo: toggles the gate on a timer until the Game Loop supplies
  // gate state from race state. The renderer itself runs no timers.
  renderer.draw({ circuit, gate: { open: Math.floor(Date.now() / 3000) % 2 === 1 } });
  requestAnimationFrame(loop);
}
loop();
