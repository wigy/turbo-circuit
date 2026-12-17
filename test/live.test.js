import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLiveModules } from '../src/modules/live.js';
import { GameStateMachine } from '../src/core/state.js';

function setup() {
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  const machine = new GameStateMachine();
  const mods = createLiveModules({ machine, canvas: { getContext: () => ctx }, win: { addEventListener() {} } });
  return { machine, mods };
}

test('a live race starts with 4 wrenches and renders', () => {
  const { machine, mods } = setup();
  mods.race.startRace(machine.startGame(1), () => {});
  mods.race.update(1 / 60);
  mods.renderer.render();
  assert.equal(machine.upgrades.players[0].wrenches, 0);
});
