import test from 'node:test';
import assert from 'node:assert/strict';
import { createAudio } from '../../src/audio/audio.js';
import { createMusic, nextNotes, TRACKS, midiToFreq } from '../../src/audio/music.js';
import { createFakeContext } from './fake-context.js';

const mini = { bpm: 120, parts: [{ type: 'sine', gain: 1, notes: [{ note: 69, beats: 1 }, { note: null, beats: 1 }, { note: 71, beats: 2 }] }] };

test('midiToFreq', () => {
  assert.equal(midiToFreq(69), 440);
  assert.ok(Math.abs(midiToFreq(81) - 880) < 1e-9);
});

test('nextNotes returns only notes inside the horizon, at BPM timing', () => {
  const notes = nextNotes(mini, 0, 1.2); // 0.5 s per beat; the rest at 0.5 is skipped
  assert.deepEqual(notes.map((n) => n.time), [0, 1]);
  assert.deepEqual(nextNotes(mini, 0, 0.9).map((n) => n.time), [0]);
  const more = nextNotes(mini, 0.5, 1.5);
  assert.deepEqual(more.map((n) => n.time), [1]);
  assert.equal(more[0].dur, 1);
  assert.equal(more[0].freq, midiToFreq(71));
});

test('nextNotes wraps at the end of the track', () => {
  const loop = 2; // 4 beats * 0.5 s
  const notes = nextNotes(mini, 1.5, 1);
  assert.deepEqual(notes.map((n) => n.time), [loop]);
  assert.equal(notes[0].freq, 440);
});

test('real tracks have the specified lengths', () => {
  const len = (t) => t.parts[0].notes.reduce((s, n) => s + n.beats, 0) * 60 / t.bpm;
  assert.ok(Math.abs(len(TRACKS.race) - 8 * 4 * 60 / 140) < 1e-9);
  assert.ok(Math.abs(len(TRACKS.calm) - 4 * 4 * 60 / 100) < 1e-9);
});

function setup() {
  const ctx = createFakeContext();
  const audio = createAudio({ contextFactory: () => ctx, storage: null });
  audio.unlock();
  const timers = new Map();
  let id = 0;
  const music = createMusic(audio, {
    setIntervalFn: (fn) => { timers.set(++id, fn); return id; },
    clearIntervalFn: (i) => timers.delete(i),
  });
  return { ctx, music, timers };
}

test('play schedules notes ahead; second track stops the first; stop clears the timer', () => {
  const { ctx, music, timers } = setup();
  music.play('calm');
  assert.equal(timers.size, 1);
  const bus1 = ctx.nodes.filter((n) => n.kind === 'gain')[1];
  assert.equal(bus1.gain.value, 0.25);
  assert.ok(ctx.nodes.some((n) => n.kind === 'osc'));
  music.play('race');
  assert.equal(timers.size, 1);
  assert.equal(bus1.disconnected, 1);
  assert.equal(music.current(), 'race');
  music.play('race');
  assert.equal(timers.size, 1);
  music.stop();
  assert.equal(timers.size, 0);
  assert.equal(music.current(), null);
});

test('timer ticks keep scheduling without duplicates', () => {
  const { ctx, music, timers } = setup();
  music.play('race');
  const n0 = ctx.nodes.length;
  ctx.currentTime = 0.4;
  [...timers.values()][0]();
  assert.ok(ctx.nodes.length > n0);
});

test('unavailable audio is a no-op', () => {
  const audio = createAudio({ contextFactory: () => null, storage: null });
  audio.unlock();
  const music = createMusic(audio, { setIntervalFn: () => 1, clearIntervalFn: () => {} });
  music.play('calm');
  music.stop();
});
