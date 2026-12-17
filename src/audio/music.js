import { tone } from './effects.js';

export const MUSIC_GAIN = 0.25;
export const STEP_MS = 100;
export const LOOKAHEAD_S = 0.5;

export const midiToFreq = (n) => 440 * 2 ** ((n - 69) / 12);

// Chord roots (MIDI) per bar and minor/major third offsets.
function buildTrack({ bpm, bars, roots, thirds, bassType, leadType, leadSteps }) {
  const bass = [];
  const lead = [];
  for (let b = 0; b < bars; b++) {
    const root = roots[b % roots.length];
    const third = thirds[b % thirds.length];
    const chord = [root + 12, root + 12 + third, root + 12 + 7, root + 12 + 12];
    if (leadSteps === 8) {
      for (let i = 0; i < 8; i++) bass.push({ note: root - 12, beats: 0.5 });
    } else {
      bass.push({ note: root - 12, beats: 2 }, { note: root - 12 + 7, beats: 2 });
    }
    for (let i = 0; i < leadSteps; i++) {
      const pat = [0, 1, 2, 3, 2, 1, 2, 3];
      lead.push({ note: chord[pat[i % pat.length]] + 12, beats: 4 / leadSteps });
    }
  }
  return {
    bpm,
    parts: [
      { type: bassType, gain: 0.5, notes: bass },
      { type: leadType, gain: 0.3, notes: lead },
    ],
  };
}

export const TRACKS = {
  race: buildTrack({
    bpm: 140, bars: 8, bassType: 'sawtooth', leadType: 'square', leadSteps: 8,
    roots: [45, 45, 41, 43, 45, 45, 41, 43], thirds: [3, 3, 4, 4],
  }),
  calm: buildTrack({
    bpm: 100, bars: 4, bassType: 'triangle', leadType: 'sine', leadSteps: 4,
    roots: [48, 45, 41, 43], thirds: [4, 3, 4, 4],
  }),
};

function loopBeats(track) {
  return Math.max(...track.parts.map((p) => p.notes.reduce((s, n) => s + n.beats, 0)));
}

/**
 * Notes whose start time lies in [position, position + horizon) seconds of track time,
 * looping past the end. `note: null` is a rest.
 * @returns {{time:number, dur:number, freq:number, type:string, gain:number}[]} sorted by time
 */
export function nextNotes(track, position, horizon) {
  const spb = 60 / track.bpm;
  const loopSec = loopBeats(track) * spb;
  const end = position + horizon;
  const out = [];
  if (!(horizon > 0) || !(loopSec > 0)) return out;
  const firstLoop = Math.floor(position / loopSec);
  const lastLoop = Math.floor(end / loopSec);
  for (const part of track.parts) {
    for (let k = firstLoop; k <= lastLoop; k++) {
      let t = k * loopSec;
      for (const n of part.notes) {
        const dur = n.beats * spb;
        if (n.note !== null && t >= position - 1e-9 && t < end - 1e-9) {
          out.push({ time: t, dur, freq: midiToFreq(n.note), type: part.type, gain: part.gain });
        }
        t += dur;
      }
    }
  }
  return out.sort((a, b) => a.time - b.time);
}

/** Look-ahead music scheduler. Only one track plays at a time. */
export function createMusic(audio, {
  tracks = TRACKS,
  setIntervalFn = (...a) => globalThis.setInterval(...a),
  clearIntervalFn = (...a) => globalThis.clearInterval(...a),
} = {}) {
  let timer = null;
  let current = null; // { name, track, bus, t0, scheduled }

  function tick() {
    const graph = audio.graph?.();
    if (!graph || !current) return;
    const { ctx, master } = graph;
    if (!current.bus) {
      current.bus = ctx.createGain();
      current.bus.gain.value = MUSIC_GAIN;
      current.bus.connect(master);
      current.t0 = ctx.currentTime;
    }
    const now = ctx.currentTime - current.t0;
    const until = now + LOOKAHEAD_S;
    const notes = nextNotes(current.track, current.scheduled, until - current.scheduled);
    for (const n of notes) {
      tone(ctx, current.bus, {
        type: n.type, freq: n.freq, start: Math.max(0, current.t0 + n.time - ctx.currentTime),
        dur: n.dur * 0.9, gain: n.gain,
      });
    }
    current.scheduled = until;
  }

  function stop() {
    if (timer !== null) clearIntervalFn(timer);
    timer = null;
    if (current?.bus) {
      try { current.bus.disconnect(); } catch { /* ignore */ }
    }
    current = null;
  }

  function play(name) {
    if (current?.name === name) return;
    const track = tracks[name];
    if (!track) return;
    stop();
    current = { name, track, bus: null, t0: 0, scheduled: 0 };
    timer = setIntervalFn(tick, STEP_MS);
    tick();
  }

  return { play, stop, current: () => current?.name ?? null };
}
