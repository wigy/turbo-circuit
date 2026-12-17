import { KEY_SETS } from './keysets.js';
import { steerTarget, stepSteering, stepThrottle } from './smoothing.js';

export function createInput(target = window) {
  let playerCount = 1;
  const keys = new Set();
  let state = [];

  function clearState() {
    keys.clear();
    state = Array.from({ length: playerCount }, () => ({ steering: 0, throttle: 0 }));
  }

  function isBound(code) {
    for (let i = 0; i < playerCount; i++) {
      const s = KEY_SETS[i];
      if (code === s.left || code === s.right || code === s.accelerate) return true;
    }
    return false;
  }

  function onKeyDown(e) {
    if (!isBound(e.code)) return;
    e.preventDefault?.();
    if (e.repeat) return;
    keys.add(e.code);
  }
  function onKeyUp(e) {
    if (!isBound(e.code)) return;
    e.preventDefault?.();
    if (e.repeat) return;
    keys.delete(e.code);
  }
  function onBlur() { keys.clear(); }

  target.addEventListener('keydown', onKeyDown);
  target.addEventListener('keyup', onKeyUp);
  target.addEventListener('blur', onBlur);
  clearState();

  return {
    setPlayerCount(n) {
      if (!Number.isInteger(n) || n < 1 || n > KEY_SETS.length) {
        throw new RangeError(`player count must be an integer in 1..${KEY_SETS.length}`);
      }
      playerCount = n;
      clearState();
    },
    getPlayerCount() { return playerCount; },
    update(dt) {
      for (let i = 0; i < playerCount; i++) {
        const k = KEY_SETS[i];
        const s = state[i];
        s.steering = stepSteering(s.steering, steerTarget(keys.has(k.left), keys.has(k.right)), dt);
        s.throttle = stepThrottle(s.throttle, keys.has(k.accelerate), dt);
      }
    },
    getControls(player) {
      if (!Number.isInteger(player) || player < 0 || player >= playerCount) {
        return { steering: 0, throttle: 0 };
      }
      const s = state[player];
      return { steering: s.steering, throttle: s.throttle };
    },
    reset() { clearState(); },
    destroy() {
      target.removeEventListener('keydown', onKeyDown);
      target.removeEventListener('keyup', onKeyUp);
      target.removeEventListener('blur', onBlur);
    },
  };
}
