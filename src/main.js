import { FixedStepLoop } from './core/loop.js';
import audio from './audio/index.js';
import { GameStateMachine } from './core/state.js';
import { Game } from './core/game.js';
import { Screens } from './ui/screens.js';
import { createStubModules } from './modules/stubs.js';

const game = new Game({
  machine: new GameStateMachine(),
  modules: createStubModules(),
  screens: new Screens(document),
});

window.addEventListener('keydown', (e) => {
  game.handleKey(e.key);
  if (['Enter', ' '].includes(e.key)) e.preventDefault();
});

// Exposed for manual testing from the console.
window.audio = audio;

const loop = new FixedStepLoop({
  update: (dt) => game.update(dt),
  render: (alpha) => game.render(alpha),
});
loop.start();
