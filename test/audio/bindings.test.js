import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmitter } from '../../src/core/events.js';
import { bindAudio, updateAudio } from '../../src/audio/bindings.js';

function setup() {
  const played = [];
  const musicCalls = [];
  const engineCalls = [];
  const events = createEmitter();
  const binding = bindAudio({
    audio: { play: (n) => played.push(n) },
    events,
    music: { play: (n) => musicCalls.push(n), stop: () => musicCalls.push('stop') },
    engineSounds: { update: (c) => engineCalls.push(c), stopAll: () => engineCalls.push('stopAll') },
  });
  return { played, musicCalls, engineCalls, events, binding };
}

test('each game event plays its effect once', () => {
  const { played, events } = setup();
  const table = {
    raceStart: 'raceStart', raceFinish: 'raceFinish', carDestroyed: 'crash', helicopterStart: 'helicopter',
    gateOpened: 'gateOpen', gateClosed: 'gateClose', wrenchCollected: 'pickup', controlLost: 'slip', upgradeBought: 'upgrade',
  };
  for (const [ev, fx] of Object.entries(table)) {
    played.length = 0;
    events.emit(ev);
    assert.deepEqual(played, [fx]);
  }
});

test('unknown events are ignored', () => {
  const { played, musicCalls, events } = setup();
  events.emit('nonsense');
  assert.deepEqual(played, []);
  assert.deepEqual(musicCalls, []);
});

test('state changes pick the music track', () => {
  const { played, musicCalls, events } = setup();
  for (const s of ['MENU', 'RACE', 'SHOP', 'RESULTS']) events.emit('stateChange', s);
  assert.deepEqual(musicCalls, ['calm', 'race', 'calm', 'calm']);
  assert.deepEqual(played, ['raceFinish']);
  events.emit('stateChange', 'GAME_OVER');
  assert.equal(musicCalls.at(-1), 'stop');
});

test('updateAudio only drives engines in the race state; leaving race stops engines', () => {
  const { engineCalls, events, binding } = setup();
  const cars = [{ id: 'a' }];
  binding.updateAudio({ state: 'MENU', cars });
  assert.deepEqual(engineCalls, []);
  binding.updateAudio({ state: 'RACE', cars });
  assert.deepEqual(engineCalls, [cars]);
  events.emit('stateChange', 'RESULTS');
  assert.equal(engineCalls.at(-1), 'stopAll');
});

test('module-level updateAudio delegates to the active binding', () => {
  const { engineCalls } = setup();
  updateAudio({ state: 'race', cars: [] });
  assert.equal(engineCalls.length, 1);
});
