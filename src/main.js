import { FixedStepLoop } from './core/loop.js';
import audio from './audio/index.js';

const canvas = document.getElementById('game');
const ctx2d = canvas.getContext('2d');
const WIDTH = 960;
const HEIGHT = 720;
canvas.width = WIDTH;
canvas.height = HEIGHT;

// Placeholder screen so the page is not blank until rendering is implemented.
function drawPlaceholder() {
  ctx2d.fillStyle = '#10163a';
  ctx2d.fillRect(0, 0, WIDTH, HEIGHT);
  ctx2d.fillStyle = '#ffd400';
  ctx2d.font = 'bold 64px monospace';
  ctx2d.textAlign = 'center';
  ctx2d.fillText('TURBO CIRCUIT', WIDTH / 2, HEIGHT / 2 - 10);
  ctx2d.fillStyle = '#fff';
  ctx2d.font = '24px monospace';
  ctx2d.fillText(audio.ready() ? 'Sound on - M to mute' : 'Press any key to enable sound', WIDTH / 2, HEIGHT / 2 + 40);
}

// Exposed for manual testing from the console.
window.audio = audio;

const loop = new FixedStepLoop({
  update(dt) {},
  render(alpha) {
    drawPlaceholder();
  },
});
loop.start();
