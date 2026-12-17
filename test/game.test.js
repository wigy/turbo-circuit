import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/core/game.js';
import { GameStateMachine, STATES } from '../src/core/state.js';

function setup() {
  const calls = { start: [], race: 0, poll: 0, render: [], audio: [] };
  let finish;
  const modules = {
    race: { startRace: (d, f) => { calls.start.push(d); finish = f; }, update: () => calls.race++ },
    input: { poll: () => calls.poll++ },
    renderer: { render: (s, a) => calls.render.push([s, a]) },
    audio: { onStateChange: (s) => calls.audio.push(s) },
  };
  const machine = new GameStateMachine();
  const game = new Game({ machine, modules });
  return { game, machine, calls, finish: (r) => finish(r) };
}

test('2 then Enter starts race 1 with humans 0 and 1', () => {
  const { game, calls } = setup();
  game.handleKey('2');
  game.handleKey('Enter');
  assert.equal(calls.start.length, 1);
  assert.deepEqual(calls.start[0].humanIds, [0, 1]);
  assert.equal(calls.start[0].raceNumber, 1);
});

test('update polls input and races only in RACE', () => {
  const { game, calls } = setup();
  game.update(0.1);
  assert.equal(calls.poll + calls.race, 0);
  game.handleKey('1'); game.handleKey('Enter');
  game.update(0.1);
  assert.equal(calls.poll, 1);
  assert.equal(calls.race, 1);
});

test('render passes snapshot and alpha in any state', () => {
  const { game, calls } = setup();
  game.render(0.5);
  assert.equal(calls.render[0][0].state, STATES.MENU);
  assert.equal(calls.render[0][1], 0.5);
});

test('mixed results -> RESULTS -> SHOP -> race 2 with survivors', () => {
  const { game, machine, calls, finish } = setup();
  game.handleKey('3'); game.handleKey('Enter');
  finish({ 0: 'advance', 1: 'eliminate', 2: 'advance' });
  assert.equal(machine.state, STATES.RESULTS);
  game.handleKey('Enter');
  assert.equal(machine.state, STATES.SHOP);
  assert.deepEqual(game.shop.panels.map((p) => p.playerIndex), [0, 2]);
  game.handleCode('KeyA'); // player 0: left -> Done
  game.handleCode('KeyW');
  game.handleCode('KeyJ'); // player 2: left -> Done
  game.handleCode('KeyI');
  assert.equal(machine.state, STATES.RACE);
  assert.deepEqual(calls.start[1].humanIds, [0, 2]);
  assert.equal(calls.start[1].raceNumber, 2);
});

test('all eliminated -> GAME_OVER, Enter -> MENU with fresh roster', () => {
  const { game, machine, finish } = setup();
  game.handleKey('1'); game.handleKey('Enter');
  finish({ 0: 'eliminate' });
  assert.equal(machine.state, STATES.GAME_OVER);
  game.handleKey('Enter');
  assert.equal(machine.state, STATES.MENU);
  game.handleKey('2'); game.handleKey('Enter');
  assert.deepEqual(machine.roster.activeIds(), [0, 1]);
});

test('race 85 with a survivor -> VICTORY', () => {
  const { game, machine, finish } = setup();
  game.handleKey('1'); game.handleKey('Enter');
  for (let i = 1; i < 85; i++) {
    finish({ 0: 'advance' });
    game.handleKey('Enter'); game.update(31);
  }
  assert.equal(machine.raceNumber, 85);
  finish({ 0: 'advance' });
  assert.equal(machine.state, STATES.VICTORY);
  game.handleKey('Enter');
  assert.equal(machine.state, STATES.MENU);
});

test('unrelated keys change nothing in any state', () => {
  const { game, machine, calls, finish } = setup();
  const junk = ['x', 'Escape', '4', 'a', 'Enter-ish'];
  const check = (state) => {
    for (const k of junk) game.handleKey(k);
    assert.equal(machine.state, state);
  };
  check(STATES.MENU);
  game.handleKey('Enter'); // no selection yet
  assert.equal(machine.state, STATES.MENU);
  game.handleKey('1'); game.handleKey('Enter');
  game.handleKey('Enter'); game.handleKey('2');
  assert.equal(machine.state, STATES.RACE);
  assert.equal(calls.start.length, 1);
  finish({ 0: 'advance' });
  check(STATES.RESULTS);
  game.handleKey('Enter');
  check(STATES.SHOP);
  game.update(31);
  finish({ 0: 'eliminate' });
  check(STATES.GAME_OVER);
});

test('audio.onStateChange is called on each transition', () => {
  const { game, calls, finish } = setup();
  game.handleKey('1'); game.handleKey('Enter');
  finish({ 0: 'advance' });
  game.handleKey('Enter');
  game.update(31);
  assert.deepEqual(calls.audio, ['RACE', 'RESULTS', 'SHOP', 'RACE']);
});

test('shop continues after 30 seconds and keys are ignored outside the shop', () => {
  const { game, machine, finish } = setup();
  game.handleKey('1'); game.handleKey('Enter');
  game.handleCode('KeyW');
  assert.equal(machine.state, STATES.RACE);
  finish({ 0: 'advance' });
  game.handleKey('Enter');
  game.update(29);
  assert.equal(machine.state, STATES.SHOP);
  game.update(1);
  assert.equal(machine.state, STATES.RACE);
});

test('auto-repeated key events are ignored in the shop', () => {
  const { game, machine, finish } = setup();
  game.handleKey('1'); game.handleKey('Enter');
  finish({ 0: 'advance' });
  game.handleKey('Enter');
  const before = JSON.stringify(game.shop);
  game.handleCode('KeyD', true);
  game.handleCode('KeyW', true);
  assert.equal(JSON.stringify(game.shop), before);
  assert.equal(machine.state, STATES.SHOP);
});
