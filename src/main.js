import { FixedStepLoop } from './core/loop.js';
import { GameStateMachine, STATES } from './core/state.js';
import { Game } from './core/game.js';
import { Screens } from './ui/screens.js';
import { createStubModules } from './modules/stubs.js';
import { createGame } from './game.js';
import { FIELD_WIDTH, FIELD_HEIGHT } from './circuits/schema.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
function resize() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(canvas.clientWidth * dpr);
  canvas.height = Math.round(canvas.clientHeight * dpr);
}
addEventListener('resize', resize);
resize();

const keys = new Set();
addEventListener('keydown', (e) => keys.add(e.code));
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

// Playable race module (with obstacles) backed by src/game.js; the state machine
// owns menu, results, shop and game over screens.
let humanIds = [];
let finish = null;
const sim = createGame({
  keys,
  onRaceEnd: (results) => {
    const cb = finish;
    finish = null;
    if (!cb) return;
    const out = {};
    for (const id of humanIds) out[id] = 'eliminate';
    for (const p of results.players) out[p.playerId] = p.advanced ? 'advance' : 'eliminate';
    cb(out);
  },
});
const race = {
  startRace(descriptor, onFinish) {
    humanIds = [...descriptor.humanIds];
    finish = onFinish;
    sim.startRace(descriptor.raceNumber, humanIds);
  },
  update: (dt) => sim.update(dt),
};

const modules = createStubModules();
modules.race = race;
modules.renderer = {
  render(snapshot) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (snapshot.state !== STATES.RACE) return;
    // Fit the logical field into the window, keeping its aspect ratio.
    const k = Math.min(canvas.width / FIELD_WIDTH, canvas.height / FIELD_HEIGHT);
    ctx.setTransform(k, 0, 0, k, (canvas.width - FIELD_WIDTH * k) / 2, (canvas.height - FIELD_HEIGHT * k) / 2);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, FIELD_WIDTH, FIELD_HEIGHT);
    ctx.clip();
    sim.render(ctx);
    ctx.restore();
  },
};

const game = new Game({
  machine: new GameStateMachine(),
  modules,
  screens: new Screens(document),
});

window.addEventListener('keydown', (e) => {
  game.handleKey(e.key);
  if (['Enter', ' '].includes(e.key)) e.preventDefault();
});

new FixedStepLoop({
  update: (dt) => game.update(dt),
  render: (alpha) => game.render(alpha),
}).start();
