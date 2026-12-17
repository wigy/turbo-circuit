import { FixedStepLoop } from './core/loop.js';
import { GameStateMachine } from './core/state.js';
import { Game } from './core/game.js';
import { Screens } from './ui/screens.js';
import { createLiveModules } from './modules/live.js';

const machine = new GameStateMachine();
const game = new Game({
  machine,
  modules: createLiveModules({ machine, canvas: document.getElementById('game') }),
  screens: new Screens(document),
});

window.addEventListener('keydown', (e) => {
  game.handleKey(e.key);
  if (['Enter', ' '].includes(e.key)) e.preventDefault();
});

const loop = new FixedStepLoop({
  update: (dt) => game.update(dt),
  render: (alpha) => game.render(alpha),
});
loop.start();
