import { createEngineSounds } from './engine-sound.js';
import { createMusic } from './music.js';

const EVENT_EFFECTS = {
  raceStart: 'raceStart',
  raceFinish: 'raceFinish',
  carDestroyed: 'crash',
  helicopterStart: 'helicopter',
  gateOpened: 'gateOpen',
  gateClosed: 'gateClose',
  wrenchCollected: 'pickup',
  controlLost: 'slip',
  upgradeBought: 'upgrade',
};

let active = null;

/**
 * Subscribes audio to game events. `events` needs `on(name, fn)`; state changes
 * arrive as `stateChange` with the new state name (case-insensitive).
 */
export function bindAudio({ audio, events, music = createMusic(audio), engineSounds = createEngineSounds(audio) }) {
  const offs = [];
  for (const [name, effect] of Object.entries(EVENT_EFFECTS)) {
    offs.push(events.on(name, () => audio.play(effect)));
  }
  offs.push(events.on('stateChange', (state) => {
    const s = String(state ?? '').toLowerCase().replace(/[\s_]/g, '');
    engineSounds.stopAll();
    if (s === 'race') music.play('race');
    else if (s === 'gameover') music.stop();
    else if (s === 'menu' || s === 'shop' || s === 'victory') music.play('calm');
    else if (s === 'results') {
      music.play('calm');
      audio.play('raceFinish');
    }
  }));

  const binding = {
    music,
    engineSounds,
    updateAudio(state) {
      if (String(state?.state ?? '').toLowerCase() !== 'race') return;
      engineSounds.update(state.cars ?? []);
    },
    dispose() {
      offs.forEach((off) => off());
      engineSounds.stopAll();
      music.stop();
      if (active === binding) active = null;
    },
  };
  active = binding;
  return binding;
}

/** Per-frame hook: `state` is `{ state, cars }`. No-op before bindAudio. */
export function updateAudio(state) {
  active?.updateAudio(state);
}
