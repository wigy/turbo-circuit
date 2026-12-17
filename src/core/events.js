/** Minimal named-event emitter. Listener errors never reach the emitter's caller. */
export function createEmitter() {
  const listeners = new Map();
  return {
    on(name, fn) {
      if (!listeners.has(name)) listeners.set(name, new Set());
      listeners.get(name).add(fn);
      return () => listeners.get(name)?.delete(fn);
    },
    emit(name, payload) {
      for (const fn of [...(listeners.get(name) ?? [])]) {
        try { fn(payload); } catch { /* keep the game running */ }
      }
    },
  };
}
