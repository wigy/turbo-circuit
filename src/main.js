// Game bootstrap: draws the circuit, four cars (one keyboard human, three
// computer drivers) and the helicopter recovery sequence.
import { FixedStepLoop } from './core/loop.js';
import audio from './audio/index.js';
import { CIRCUITS } from './circuits/index.js';
import { distanceToWall } from './circuits/geometry.js';
import { createCar, stepCars } from './vehicle/index.js';
import { DEFAULT_STATS } from './vehicle/constants.js';
import { applyUpgrades } from '../js/upgrades.js';
import { createDriver } from './ai/driver.js';
import { KEY_SETS } from './input/keysets.js';
import { steerTarget, stepSteering, stepThrottle } from './input/smoothing.js';
import { startRecovery, updateRecovery, isRecovering } from './recovery.js';
import { drawRecovery } from './recovery-render.js';
import { GameStateMachine } from './core/state.js';
import { Game } from './core/game.js';
import { Screens } from './ui/screens.js';
import { createStubModules } from './modules/stubs.js';
import { createRenderer } from './render/renderer.js';
import { createEmitter } from './core/events.js';
import { bindAudio } from './audio/bindings.js';


const circuit = CIRCUITS[0];
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const COLORS = ['#ff3b3b', '#3bb0ff', '#ffd23b', '#46d36a'];
const screen = { W: circuit.width, H: circuit.height };
const track = { centerline: circuit.racingLine, bridges: [], obstacles: [], gate: null };

const cars = circuit.grid.slice(0, 4).map((g, i) => {
  const car = createCar({ id: `car${i}`, x: g.x, y: g.y, heading: g.heading });
  car.color = COLORS[i];
  car.angle = g.heading;
  car.human = i === 0;
  car.driver = i === 0 ? null : createDriver({ line: circuit.racingLine, skill: { maxSpeedFactor: 0.8 } });
  car.input = { steer: 0, throttle: 0 };
  return car;
});

const down = new Set();
addEventListener('keydown', (e) => down.add(e.code));
addEventListener('keyup', (e) => down.delete(e.code));

const world = {};
// Wall normal: gradient of the distance to the nearest wall.
world.classify = (x, y, r) => {
  const d = distanceToWall(circuit, { x, y });
  if (d >= r) return { type: 'free' };
  const e = 1;
  const nx = distanceToWall(circuit, { x: x + e, y }) - distanceToWall(circuit, { x: x - e, y });
  const ny = distanceToWall(circuit, { x, y: y + e }) - distanceToWall(circuit, { x, y: y - e });
  const len = Math.hypot(nx, ny) || 1;
  return { type: 'wall', nx: nx / len, ny: ny / len, depth: r - d };
};

const audioEvents = createEmitter();
const audioBinding = bindAudio({ audio, events: audioEvents });
let raceActive = false; // game events are only announced during a race

let clock = 0;

function sceneUpdate(dt) {
  clock += dt;
  const keys = KEY_SETS[0];
  for (const car of cars) {
    if (isRecovering(car)) {
      updateRecovery(car, dt, cars);
      if (!car.recovery) { // helicopter done: drivable again
        car.heading = car.angle;
        car.state = 'running';
        car.controlLossTimer = 0;
      }
      continue;
    }
    if (car.state !== 'running') continue;
    if (car.human) {
      car.input.steer = stepSteering(car.input.steer, steerTarget(down.has(keys.left), down.has(keys.right)), dt);
      car.input.throttle = stepThrottle(car.input.throttle, down.has(keys.accelerate), dt);
    } else {
      car.input = car.driver.update(car, dt, { obstacles: [] });
    }
  }
  const inputs = Object.fromEntries(cars.map((c) => [c.id, c.input]));
  const events = stepCars({ cars, inputs, world, dt });
  for (const ev of events) {
    if (raceActive && ev.type === 'controlLost') audioEvents.emit('controlLost', ev);
    if (ev.type !== 'destroyed') continue;
    if (raceActive) audioEvents.emit('carDestroyed', ev);
    const car = cars.find((c) => c.id === ev.carId);
    car.angle = car.heading;
    startRecovery(car, track, cars, clock);
    car.recovery.screen = screen;
    if (raceActive) audioEvents.emit('helicopterStart', { carId: car.id });
  }
}

function drawCar(car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  ctx.fillStyle = car.color;
  ctx.fillRect(-12, -7, 24, 14);
  ctx.fillStyle = '#111';
  ctx.fillRect(2, -5, 6, 10);
  ctx.restore();
}

// Static scene first (renderer clears and sets the shared viewport transform),
// then the dynamic entities on top in the same transform.
const renderer = createRenderer(canvas);
addEventListener('resize', () => renderer.resize());
const frame = { circuit, gate: { open: false } };

function drawEntities(c) {
  // The normal sprite is hidden while destroyed or recovering; drawRecovery shows wreck/new car.
  for (const car of cars) if (car.state === 'running' && !isRecovering(car)) drawCar(car);
  for (const car of cars) drawRecovery(c, car, clock);
}

function sceneRender() {
  renderer.draw(frame, drawEntities);
}

// The game core drives menu/results/shop screens; the track scene (cars and
// helicopter recovery) runs underneath and is rendered through the renderer module.
const modules = createStubModules();
modules.renderer = { render: sceneRender };
modules.audio = {
  onStateChange(state) {
    const wasRace = raceActive;
    raceActive = state === 'RACE';
    audioEvents.emit('stateChange', state);
    if (raceActive) audioEvents.emit('raceStart', { state });
    // The results screen plays its own sting; other exits announce the finish.
    else if (wasRace && state !== 'RESULTS') audioEvents.emit('raceFinish', { state });
  },
};
const game = new Game({
  machine: new GameStateMachine(),
  modules,
  screens: new Screens(document),
});

// Next race setup: the human car gets its stats scaled by the purchased upgrade levels.
game.machine.onChange((state) => {
  const up = game.machine.upgrades;
  if (state === 'RACE' && up) cars[0].stats = applyUpgrades(DEFAULT_STATS, up.players[0].levels);
});

window.addEventListener('keydown', (e) => {
  game.handleKey(e.key);
  game.handleCode(e.code, e.repeat);
  if (['Enter', ' '].includes(e.key)) e.preventDefault();
});

// Exposed for manual testing from the console.
window.audio = audio;

audioEvents.emit('stateChange', game.machine.state);

const loop = new FixedStepLoop({
  update: (dt) => { game.update(dt); sceneUpdate(dt); },
  render: (alpha) => {
    game.render(alpha);
    audioBinding.updateAudio({ state: game.machine.state, cars });
  },
});
loop.start();
