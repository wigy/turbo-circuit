import { FixedStepLoop } from './core/loop.js';
import { createGame } from './game.js';
import { FIELD_WIDTH, FIELD_HEIGHT } from './circuits/schema.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const keys = new Set();
addEventListener('keydown', (e) => keys.add(e.code));
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

// ?race=N starts at that race (debug/QA).
const param = Number(new URLSearchParams(location.search).get('race'));
const startRaceNumber = Number.isInteger(param) && param >= 1 ? param : 1;
const { update, render } = createGame({ keys, startRaceNumber });

function resize() {
  canvas.width = FIELD_WIDTH;
  canvas.height = FIELD_HEIGHT;
}
resize();

new FixedStepLoop({ update, render: () => render(ctx) }).start();
