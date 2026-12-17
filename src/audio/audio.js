const STORAGE_KEY = 'turbo-circuit.muted';
const THROTTLE_SECONDS = 0.04;
const MASTER_VOLUME = 0.5;

function defaultContextFactory() {
  const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
  return new Ctor();
}

function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * Creates the audio engine. All failures degrade to a silent no-op.
 * @param {{contextFactory?: () => any, storage?: any, effects?: object}} [options]
 */
export function createAudio({ contextFactory = defaultContextFactory, storage = defaultStorage(), effects = {} } = {}) {
  let ctx = null;
  let master = null;
  let failed = false;
  let muted = false;
  let paused = false;
  const lastStart = new Map();

  try {
    muted = storage?.getItem(STORAGE_KEY) === '1';
  } catch {
    muted = false;
  }

  function applyVolume() {
    if (master) master.gain.value = muted ? 0 : MASTER_VOLUME;
  }

  function persist() {
    try {
      storage?.setItem(STORAGE_KEY, muted ? '1' : '0');
    } catch {
      /* session-only mute */
    }
  }

  function unlock() {
    if (failed) return;
    try {
      if (!ctx) {
        ctx = contextFactory();
        if (!ctx) {
          failed = true;
          return;
        }
        master = ctx.createGain();
        master.connect(ctx.destination);
        applyVolume();
      }
      if (ctx.state === 'suspended' && !paused) {
        const p = ctx.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } catch {
      failed = true;
      ctx = null;
      master = null;
    }
  }

  function play(name, opts = {}) {
    if (muted || !ctx || failed) return;
    if (ctx.state === 'suspended' && !paused) unlock();
    const effect = effects[name];
    if (!effect) {
      if (globalThis.location?.hostname === 'localhost' || globalThis.location?.hostname === '127.0.0.1') console.warn(`audio: unknown effect "${name}"`);
      return;
    }
    const now = ctx.currentTime;
    const last = lastStart.get(name);
    if (last !== undefined && now - last < THROTTLE_SECONDS) return;
    lastStart.set(name, now);
    try {
      effect(ctx, master, opts);
    } catch {
      /* never throw into the game loop */
    }
  }

  function setMuted(value) {
    muted = !!value;
    applyVolume();
    persist();
  }

  /** Suspends or resumes the context (page hidden / visible). */
  function setPaused(value) {
    paused = !!value;
    if (!ctx || failed) return;
    try {
      const p = paused ? ctx.suspend?.() : ctx.resume?.();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch {
      /* ignore */
    }
  }

  return {
    unlock,
    setPaused,
    /** Live context and master bus for continuous sources, or null when unavailable or muted-out. */
    graph: () => (ctx && master && !failed ? { ctx, master } : null),
    play,
    setMuted,
    toggleMuted() {
      setMuted(!muted);
      return muted;
    },
    isMuted: () => muted,
    ready: () => !!ctx && !failed,
    running: () => !!ctx && !failed && ctx.state === 'running',
  };
}
