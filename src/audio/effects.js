function disconnectOnEnd(node, ...others) {
  node.onended = () => {
    try {
      node.disconnect();
      others.forEach((n) => n.disconnect());
    } catch {
      /* already disconnected */
    }
  };
}

/** Oscillator with gain envelope, optional frequency sweep. */
export function tone(ctx, dest, { type = 'sine', freq, endFreq, start = 0, dur = 0.1, gain = 0.3 }) {
  const t0 = ctx.currentTime + start;
  const t1 = t0 + dur;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (endFreq !== undefined) osc.frequency.linearRampToValueAtTime(endFreq, t1);
  g.gain.setValueAtTime(gain, t0);
  g.gain.linearRampToValueAtTime(0, t1);
  osc.connect(g);
  g.connect(dest);
  osc.start(t0);
  osc.stop(t1);
  disconnectOnEnd(osc, g);
}

/** Low-passed white noise burst. Optional amplitude modulation (Hz). */
export function noise(ctx, dest, { dur = 0.2, filterFreq = 2000, gain = 0.3, start = 0, amFreq } = {}) {
  const t0 = ctx.currentTime + start;
  const t1 = t0 + dur;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(filterFreq, t0);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.linearRampToValueAtTime(0, t1);
  src.connect(filter);
  filter.connect(g);
  g.connect(dest);
  const extra = [filter, g];
  if (amFreq) {
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.setValueAtTime(amFreq, t0);
    depth.gain.setValueAtTime(gain * 0.5, t0);
    lfo.connect(depth);
    depth.connect(g.gain);
    lfo.start(t0);
    lfo.stop(t1);
    disconnectOnEnd(lfo, depth);
  }
  src.start(t0);
  src.stop(t1);
  disconnectOnEnd(src, ...extra);
}

export const effects = {
  crash(ctx, dest) {
    noise(ctx, dest, { dur: 0.4, filterFreq: 1800, gain: 0.5 });
    tone(ctx, dest, { type: 'sine', freq: 120, endFreq: 40, dur: 0.4, gain: 0.6 });
  },
  gateOpen(ctx, dest) {
    tone(ctx, dest, { type: 'square', freq: 440, dur: 0.08, gain: 0.2 });
    tone(ctx, dest, { type: 'square', freq: 660, start: 0.08, dur: 0.12, gain: 0.2 });
  },
  gateClose(ctx, dest) {
    tone(ctx, dest, { type: 'square', freq: 660, dur: 0.08, gain: 0.2 });
    tone(ctx, dest, { type: 'square', freq: 330, start: 0.08, dur: 0.12, gain: 0.2 });
  },
  pickup(ctx, dest) {
    [523, 659, 784, 1047].forEach((freq, i) =>
      tone(ctx, dest, { type: 'triangle', freq, start: i * 0.05, dur: 0.08, gain: 0.25 }));
  },
  helicopter(ctx, dest) {
    noise(ctx, dest, { dur: 2.5, filterFreq: 400, gain: 0.5, amFreq: 20 });
  },
  slip(ctx, dest) {
    tone(ctx, dest, { type: 'sawtooth', freq: 700, endFreq: 200, dur: 0.5, gain: 0.2 });
    tone(ctx, dest, { type: 'sawtooth', freq: 720, endFreq: 180, start: 0.05, dur: 0.5, gain: 0.15 });
  },
  raceStart(ctx, dest) {
    [0, 0.6, 1.2].forEach((s) => tone(ctx, dest, { type: 'square', freq: 440, start: s, dur: 0.3, gain: 0.25 }));
    tone(ctx, dest, { type: 'square', freq: 880, start: 1.8, dur: 0.6, gain: 0.25 });
  },
  raceFinish(ctx, dest) {
    [523, 659, 784, 1047].forEach((freq, i) =>
      tone(ctx, dest, { type: 'square', freq, start: i * 0.15, dur: i === 3 ? 0.5 : 0.14, gain: 0.22 }));
  },
  upgrade(ctx, dest) {
    tone(ctx, dest, { type: 'sine', freq: 880, dur: 0.15, gain: 0.3 });
    tone(ctx, dest, { type: 'sine', freq: 1320, start: 0.12, dur: 0.3, gain: 0.3 });
  },
};
