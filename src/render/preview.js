import { createRenderer } from './renderer.js';
import { circuitForRace } from '../circuits/index.js';
import { createGate } from '../gate.js';

// Debug hooks (scene preview until the Game Loop builds frames from race state):
// Opt-in page: open preview.html (not loaded by the game's index.html).
//   ?race=N in the URL, or [ / ] to change race (circuit via circuitForRace)
//   G: toggle the gate by hand (otherwise it follows the real gate timer)
//   window.debug = { setRace(n), setGate(true|false|null) }
const params = new URLSearchParams(location.search);
let raceNumber = Math.max(1, parseInt(params.get('race'), 10) || 1);
let forcedGate = params.has('gate') ? params.get('gate') === 'open' : null;
const gate = createGate();
const hud = document.getElementById('debug');

function currentCircuit() {
  try {
    return { circuit: circuitForRace(raceNumber), error: null };
  } catch (e) {
    return { circuit: null, error: e.message };
  }
}

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);
window.addEventListener('resize', () => renderer.resize());

function setRace(n) {
  raceNumber = Math.max(1, n | 0);
  gate.reset();
}
function setGate(v) { forcedGate = v; }
window.debug = { setRace, setGate };
window.addEventListener('keydown', (e) => {
  if (e.code === 'BracketRight') setRace(raceNumber + 1);
  else if (e.code === 'BracketLeft') setRace(raceNumber - 1);
  else if (e.code === 'KeyG') forcedGate = forcedGate === null ? !gate.isOpen() : !forcedGate;
});

let last = performance.now();
function loop(now) {
  gate.update(now - last);
  last = now;
  const { circuit, error } = currentCircuit();
  const open = forcedGate === null ? gate.isOpen() : forcedGate;
  if (circuit) renderer.draw({ circuit, gate: { open } });
  if (hud) {
    hud.textContent = error
      ? `Race ${raceNumber}: ${error}  ([ / ] race, G gate)`
      : `Race ${raceNumber} - ${circuit.name || circuit.id} - gate ${open ? 'open' : 'closed'}  ([ / ] race, G gate)`;
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
