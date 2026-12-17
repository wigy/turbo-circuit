import { BASE_MAX } from '../vehicle/constants.js';

export const IDLE_FREQ = 60;
export const TOP_FREQ = 220;
export const HUMAN_GAIN = 0.09;
export const COMPUTER_GAIN = 0.05;
const TIME_CONSTANT = 0.05;

export function engineFrequency(ratio) {
  const r = Math.min(1, Math.max(0, Number.isFinite(ratio) ? ratio : 0));
  return IDLE_FREQ + (TOP_FREQ - IDLE_FREQ) * r;
}

function audible(car) {
  return car.state === 'running' && !car.recovery;
}

function createVoice(ctx, master) {
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  filter.type = 'lowpass';
  filter.frequency.value = 600;
  osc.frequency.value = IDLE_FREQ;
  gain.gain.value = 0;
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  osc.start();
  return {
    osc, gain,
    dispose() {
      try {
        osc.stop();
        osc.disconnect();
        filter.disconnect();
        gain.disconnect();
      } catch { /* already stopped */ }
    },
  };
}

/** One engine voice per car id; silent no-op when audio is unavailable. */
export function createEngineSounds(audio) {
  const voices = new Map();

  function stopAll() {
    for (const v of voices.values()) v.dispose();
    voices.clear();
  }

  function update(cars) {
    const graph = audio.graph?.();
    if (!graph) return;
    const { ctx, master } = graph;
    const seen = new Set();
    for (const car of cars) {
      seen.add(car.id);
      let voice = voices.get(car.id);
      if (!voice) {
        voice = createVoice(ctx, master);
        voices.set(car.id, voice);
      }
      const top = BASE_MAX * (car.stats?.topSpeed ?? 1);
      const freq = engineFrequency(top > 0 ? (car.speed || 0) / top : 0);
      const level = !audible(car) ? 0 : car.human ? HUMAN_GAIN : COMPUTER_GAIN;
      voice.osc.frequency.setTargetAtTime(freq, ctx.currentTime, TIME_CONSTANT);
      voice.gain.gain.setTargetAtTime(level, ctx.currentTime, TIME_CONSTANT);
    }
    for (const [id, voice] of voices) {
      if (!seen.has(id)) {
        voice.dispose();
        voices.delete(id);
      }
    }
  }

  return { update, stopAll, voiceCount: () => voices.size };
}
