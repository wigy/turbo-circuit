const MAX_FRAME_DELTA = 0.25;

export class FixedStepLoop {
  constructor({ step = 1 / 60, maxStepsPerFrame = 5, update = () => {}, render = () => {} } = {}) {
    this.step = step;
    this.maxStepsPerFrame = maxStepsPerFrame;
    this.update = update;
    this.render = render;
    this.accumulator = 0;
    this._handle = null;
    this._running = false;
  }

  advance(elapsedSeconds) {
    this.accumulator += elapsedSeconds;
    let steps = 0;
    while (this.accumulator >= this.step && steps < this.maxStepsPerFrame) {
      this.update(this.step);
      this.accumulator -= this.step;
      steps++;
    }
    if (this.accumulator >= this.step) this.accumulator = 0;
    this.render(this.accumulator / this.step);
  }

  start(raf = globalThis.requestAnimationFrame.bind(globalThis), now = () => performance.now()) {
    if (this._running) return;
    this._running = true;
    this._cancel = typeof globalThis.cancelAnimationFrame === 'function'
      ? globalThis.cancelAnimationFrame.bind(globalThis) : null;
    let last = null;
    const frame = (timestamp) => {
      if (!this._running) return;
      const t = timestamp ?? now();
      const delta = last === null ? 0 : Math.min(Math.max((t - last) / 1000, 0), MAX_FRAME_DELTA);
      last = t;
      this.advance(delta);
      if (this._running) this._handle = raf(frame);
    };
    last = now();
    this._handle = raf(frame);
  }

  stop() {
    this._running = false;
    if (this._handle !== null && this._cancel) this._cancel(this._handle);
    this._handle = null;
  }
}
