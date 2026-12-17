// Test helper: fake AudioContext recording nodes.
export function createFakeContext({ state = 'running' } = {}) {
  const ctx = {
    currentTime: 0,
    sampleRate: 100,
    state,
    nodes: [],
    resumed: 0,
    destination: { kind: 'destination' },
    resume() { ctx.resumed++; ctx.state = 'running'; return Promise.resolve(); },
  };
  const param = () => ({
    value: 0,
    setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {},
  });
  const node = (kind, extra = {}) => {
    const n = {
      kind, started: 0, stopped: 0, connected: [],
      connect(d) { n.connected.push(d); }, disconnect() {},
      ...extra,
    };
    ctx.nodes.push(n);
    return n;
  };
  const source = (kind, extra) => node(kind, {
    start(t) { this.started++; this.startAt = t; },
    stop(t) { this.stopped++; this.stopAt = t; },
    ...extra,
  });
  ctx.createGain = () => node('gain', { gain: param() });
  ctx.createOscillator = () => source('osc', { frequency: param() });
  ctx.createBufferSource = () => source('buffer');
  ctx.createBiquadFilter = () => node('filter', { frequency: param() });
  ctx.createBuffer = (c, len) => ({ getChannelData: () => new Float32Array(len) });
  return ctx;
}
