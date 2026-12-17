import { FixedStepLoop } from './core/loop.js';
import { GameStateMachine } from './core/state.js';
import { Game } from './core/game.js';
import { Screens } from './ui/screens.js';
import { createStubModules } from './modules/stubs.js';
import { createRenderer } from './render/renderer.js';
import { circuitForRace } from './circuits/index.js';

const game = new Game({
  machine: new GameStateMachine(),
  modules: createStubModules(),
  screens: new Screens(document),
});

// Until race management builds frames, draw the current race's circuit with the gate closed.
const renderer = createRenderer(document.getElementById('game'));
window.addEventListener('resize', () => renderer.resize());

window.addEventListener('keydown', (e) => {
  game.handleKey(e.key);
  if (['Enter', ' '].includes(e.key)) e.preventDefault();
});

const loop = new FixedStepLoop({
  update: (dt) => game.update(dt),
  render: (alpha) => {
    game.render(alpha);
    const race = Math.max(1, game.machine.raceNumber || 1);
    renderer.draw({ circuit: circuitForRace(race), gate: { open: false } });
  },
});
loop.start();
