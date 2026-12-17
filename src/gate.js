/**
 * Shortcut Gate state machine.
 *
 * Usage (other modules):
 *   const gate = createGate();       // Race Management: one gate per race
 *   gate.update(dtMs);               // Race Management: once per physics tick (game time)
 *   gate.isOpen() / gate.isClosed(); // Physics, AI, rendering (read-only)
 *   gate.remainingMs();              // ms until the next toggle
 *   gate.reset();                    // start of each race
 *
 * The gate starts closed by default, uses game time (pauses with the game),
 * and holds no references to cars or circuits. No DOM access.
 */
export const DEFAULT_TIMING = {
  closedMin: 4000, closedMax: 10000, // ms the gate stays closed
  openMin: 2000, openMax: 4000       // ms the gate stays open
};

function validateTiming(t) {
  for (const [min, max] of [['closedMin', 'closedMax'], ['openMin', 'openMax']]) {
    const a = t[min], b = t[max];
    if (!(Number.isFinite(a) && a > 0)) throw new RangeError(`${min} must be a positive number`);
    if (!Number.isFinite(b)) throw new RangeError(`${max} must be a finite number`);
    if (a > b) throw new RangeError(`${min} must not exceed ${max}`);
  }
}

export function createGate({ rng = Math.random, timing = DEFAULT_TIMING, startOpen = false } = {}) {
  validateTiming(timing);
  const t = { ...timing };
  let open = !!startOpen;
  let remaining = 0;

  const draw = () => {
    const [min, max] = open ? [t.openMin, t.openMax] : [t.closedMin, t.closedMax];
    return min + rng() * (max - min);
  };

  remaining = draw();

  return {
    update(dtMs) {
      if (!(dtMs > 0)) return;
      let left = dtMs;
      while (left >= remaining) {
        left -= remaining;
        open = !open;
        remaining = draw();
      }
      remaining -= left;
    },
    isOpen: () => open,
    isClosed: () => !open,
    remainingMs: () => remaining,
    reset() {
      open = !!startOpen;
      remaining = draw();
    }
  };
}
