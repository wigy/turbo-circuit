import { FixedStepLoop } from './core/loop.js';
import { createRenderer } from './render/renderer.js';
import { circuitForRace } from './circuits/index.js';

// Until race management builds frames, draw the first circuit with the gate closed.
const renderer = createRenderer(document.getElementById('game'));
window.addEventListener('resize', () => renderer.resize());
const frame = { circuit: circuitForRace(1), gate: { open: false } };

const loop = new FixedStepLoop({
  update(dt) {},
  render(alpha) { renderer.draw(frame); },
});
loop.start();
