import { FixedStepLoop } from './core/loop.js';
import { GameStateMachine, STATES } from './core/state.js';
import { Game } from './core/game.js';
import { Screens } from './ui/screens.js';
import { createStubModules } from './modules/stubs.js';
import { createGame } from './game.js';
import { FIELD_WIDTH, FIELD_HEIGHT } from './circuits/schema.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = FIELD_WIDTH;
canvas.height = FIELD_HEIGHT;

const keys = new Set();
addEventListener('keydown', (e) => keys.add(e.code));
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

// Playable race module (with obstacles) backed by src/game.js; the state machine
// owns menu, results, shop and game over screens.
let humanId = null;
let finish = null;
const sim = createGame({
  keys,
  onRaceEnd: (results) => {
    const cb = finish;
    finish = null;
    if (cb) cb({ [humanId]: results.advancing.length ? 'advance' : 'eliminate' });
  },
});
const race = {
  startRace(descriptor, onFinish) {
    humanId = descriptor.humanIds[0];
    finish = onFinish;
    sim.startRace(descriptor.raceNumber);
  },
  update: (dt) => sim.update(dt),
};

const modules = createStubModules();
modules.race = race;
modules.renderer = {
  render(snapshot) {
    if (snapshot.state === STATES.RACE) sim.render(ctx);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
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
