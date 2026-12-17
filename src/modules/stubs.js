/** No-op replacements for modules that don't exist yet. */

/** Finishes immediately, advancing every human. */
export function createStubRace() {
  return {
    startRace(descriptor, onFinish) {
      const results = {};
      for (const id of descriptor.humanIds) results[id] = 'advance';
      onFinish(results);
    },
    update() {},
  };
}

export const createStubInput = () => ({ poll() {} });
export const createStubRenderer = () => ({ render() {} });
export const createStubAudio = () => ({ onStateChange() {} });

export function createStubModules() {
  return {
    race: createStubRace(),
    input: createStubInput(),
    renderer: createStubRenderer(),
    audio: createStubAudio(),
  };
}
