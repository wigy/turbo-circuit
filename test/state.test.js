import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GameStateMachine, STATES } from '../src/core/state.js';
import { circuitFor, FINAL_RACE } from '../src/core/constants.js';

const adv = (...ids) => Object.fromEntries(ids.map((i) => [i, 'advance']));

function atRace(n, players = 1) {
  const g = new GameStateMachine();
  g.startGame(players);
  while (g.raceNumber < n) {
    g.finishRace(adv(...g.roster.activeIds()));
    g.continueFromResults();
    g.finishShop();
  }
  return g;
}

test('startGame gives race 1 and the right humans', () => {
  const g = new GameStateMachine();
  assert.equal(g.state, STATES.MENU);
  const d = g.startGame(3);
  assert.deepEqual(d, { raceNumber: 1, circuit: 0, humanIds: [0, 1, 2] });
  assert.equal(g.state, STATES.RACE);
});

test('partial elimination keeps survivors; eliminated never return', () => {
  const g = new GameStateMachine();
  g.startGame(3);
  assert.equal(g.finishRace({ 0: 'eliminate', 1: 'advance', 2: 'eliminate' }), STATES.RESULTS);
  g.continueFromResults();
  assert.deepEqual(g.finishShop().humanIds, [1]);
  g.finishRace({ 1: 'advance' });
  g.continueFromResults();
  assert.deepEqual(g.finishShop().humanIds, [1]);
});

test('all eliminated gives GAME_OVER', () => {
  const g = new GameStateMachine();
  g.startGame(2);
  assert.equal(g.finishRace({ 0: 'eliminate', 1: 'eliminate' }), STATES.GAME_OVER);
});

test('race 85 with a survivor gives VICTORY, with none GAME_OVER', () => {
  const g = atRace(FINAL_RACE);
  assert.equal(g.raceNumber, 85);
  assert.equal(g.finishRace({ 0: 'advance' }), STATES.VICTORY);
  const h = atRace(FINAL_RACE);
  assert.equal(h.finishRace({ 0: 'eliminate' }), STATES.GAME_OVER);
});

test('RESULTS, SHOP, RACE cycle increments the race number', () => {
  const g = new GameStateMachine();
  g.startGame(1);
  g.finishRace({ 0: 'advance' });
  assert.equal(g.state, STATES.RESULTS);
  g.continueFromResults();
  assert.equal(g.state, STATES.SHOP);
  const d = g.finishShop();
  assert.equal(g.state, STATES.RACE);
  assert.equal(d.raceNumber, 2);
  assert.equal(d.circuit, 1);
});

test('invalid calls throw naming state and call', () => {
  const g = new GameStateMachine();
  assert.throws(() => g.finishRace({}), /finishRace.*MENU/);
  assert.throws(() => g.continueFromResults(), /continueFromResults/);
  assert.throws(() => g.finishShop(), /finishShop/);
  assert.throws(() => g.returnToMenu(), /returnToMenu/);
  g.startGame(1);
  assert.throws(() => g.startGame(1), /startGame.*RACE/);
  assert.throws(() => g.returnToMenu(), /returnToMenu/);
  g.finishRace({ 0: 'advance' });
  assert.throws(() => g.finishShop(), /finishShop.*RESULTS/);
});

test('returnToMenu works from GAME_OVER and allows a fresh roster', () => {
  const g = new GameStateMachine();
  g.startGame(2);
  g.finishRace({ 0: 'eliminate', 1: 'eliminate' });
  g.returnToMenu();
  assert.equal(g.state, STATES.MENU);
  assert.deepEqual(g.startGame(2).humanIds, [0, 1]);
});

test('onChange fires with (new, old)', () => {
  const g = new GameStateMachine();
  const calls = [];
  g.onChange((n, o) => calls.push([n, o]));
  g.startGame(1);
  g.finishRace({ 0: 'advance' });
  assert.deepEqual(calls, [['RACE', 'MENU'], ['RESULTS', 'RACE']]);
});

test('circuitFor mapping', () => {
  assert.equal(circuitFor(1), 0);
  assert.equal(circuitFor(8), 7);
  assert.equal(circuitFor(9), 0);
  assert.equal(circuitFor(85), 'super-speedway');
});

test('upgrade state is created at start, kept across races, reset at game over', () => {
  const g = new GameStateMachine();
  assert.equal(g.upgrades, null);
  g.startGame(2);
  g.upgrades.players[1].wrenches = 2;
  g.finishRace({ 0: 'advance', 1: 'advance' });
  g.continueFromResults();
  g.finishShop();
  assert.equal(g.upgrades.players[1].wrenches, 2);
  g.finishRace({ 0: 'eliminate', 1: 'eliminate' });
  assert.equal(g.state, STATES.GAME_OVER);
  assert.equal(g.upgrades.players[1].wrenches, 0);
  g.returnToMenu();
  g.startGame(1);
  assert.equal(g.upgrades.players[0].wrenches, 0);
});
