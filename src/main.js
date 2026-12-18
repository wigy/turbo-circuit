import { FixedStepLoop } from './core/loop.js';
import audio from './audio/index.js';
import { createEmitter } from './core/events.js';
import { bindAudio } from './audio/bindings.js';
import { GameStateMachine, STATES } from './core/state.js';
import { Game } from './core/game.js';
import { Screens } from './ui/screens.js';
import { applyDebugLink } from './ui/debug.js';
import { createStubModules } from './modules/stubs.js';
import { createGame } from './game.js';
import { applyUpgrades } from '../js/upgrades.js';
import { DEFAULT_STATS } from './vehicle/constants.js';
import { createRenderer } from './render/renderer.js';

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);
addEventListener('resize', () => renderer.resize());

const keys = new Set();
addEventListener('keydown', (e) => keys.add(e.code));
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

// Playable race module (with obstacles) backed by src/game.js; the state machine
// owns menu, results, shop and game over screens.
const audioEvents = createEmitter();
const audioBinding = bindAudio({ audio, events: audioEvents });
let raceActive = false; // game events are only announced during a race

let humanIds = [];
let finish = null;
const sim = createGame({
  keys,
  getUpgrades: () => game.machine.upgrades,
  onEvent: (ev) => {
    if (!raceActive) return;
    if (ev.type === 'controlLost') audioEvents.emit('controlLost', ev);
    else if (ev.type === 'destroyed') {
      audioEvents.emit('carDestroyed', ev);
      audioEvents.emit('helicopterStart', { carId: ev.carId });
    }
  },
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
    // Human cars get their stats scaled by the purchased upgrade levels.
    const up = game.machine.upgrades;
    humanIds.forEach((id, i) => {
      const p = up && up.players[id];
      if (p) sim.game.cars[i].stats = applyUpgrades(DEFAULT_STATS, p.levels);
    });
  },
  update: (dt) => sim.update(dt),
};

const modules = createStubModules();
modules.race = race;
modules.audio = {
  onStateChange(state) {
    const wasRace = raceActive;
    raceActive = state === STATES.RACE;
    audioEvents.emit('stateChange', state);
    if (raceActive) audioEvents.emit('raceStart', { state });
    // The results screen plays its own sting; other exits announce the finish.
    else if (wasRace && state !== STATES.RESULTS) audioEvents.emit('raceFinish', { state });
  },
};
modules.renderer = {
  render(snapshot) {
    if (snapshot.state === STATES.RACE) renderer.draw(sim.frame(), sim.drawEntities);
    else renderer.draw({ circuit: {}, gate: { open: false } });
  },
};

applyDebugLink(document, location.search);

const game = new Game({
  machine: new GameStateMachine(),
  modules,
  screens: new Screens(document),
});

window.addEventListener('keydown', (e) => {
  game.handleKey(e.key);
  game.handleCode(e.code, e.repeat);
  if (['Enter', ' '].includes(e.key)) e.preventDefault();
});

// Exposed for manual testing from the console.
window.audio = audio;

audioEvents.emit('stateChange', game.machine.state);

new FixedStepLoop({
  update: (dt) => game.update(dt),
  render: (alpha) => {
    game.render(alpha);
    audioBinding.updateAudio({ state: game.machine.state, cars: sim.game.cars });
  },
}).start();
