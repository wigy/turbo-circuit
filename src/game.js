// Minimal playable race wiring: 1-3 humans (one key set each) fill the first grid slots; computer cars fill the rest.
// Race lifecycle for obstacles: startRace on race start, update each tick after car
// physics, drawObstacles after the track and before the cars, clear on race end.
import { CIRCUITS, circuitForRace, distanceToWall, bridgeStatus } from './circuits/index.js';
import { FIELD_WIDTH, FIELD_HEIGHT } from './circuits/schema.js';
import { createCar, stepCars } from './vehicle/index.js';
import { startRecovery, updateRecovery, isRecovering } from './recovery.js';
import { drawRecovery } from './recovery-render.js';
import { CAR_RADIUS } from './vehicle/constants.js';
import { createRace, updateRace, getResults } from './race/race.js';
import { createAiField } from './ai/field.js';
import { KEY_SETS } from './input/keysets.js';
import { steerTarget, stepSteering, stepThrottle } from './input/smoothing.js';
import { ObstacleManager, createPhysicsAdapter, drawObstacles, mulberry32 } from './obstacles/index.js';

const CHECKPOINT_PAD = 14;
const COLOURS = ['#ffd400', '#ff4040', '#40a0ff', '#40e070'];

export function circuitFor(raceNumber) {
  try {
    return circuitForRace(raceNumber);
  } catch {
    return CIRCUITS[(raceNumber - 1) % CIRCUITS.length];
  }
}

// Race management wants checkpoint rectangles; circuits define segments.
function checkpointRects(circuit) {
  return circuit.checkpoints.map(({ a, b }) => ({
    x: Math.min(a.x, b.x) - CHECKPOINT_PAD,
    y: Math.min(a.y, b.y) - CHECKPOINT_PAD,
    w: Math.abs(a.x - b.x) + 2 * CHECKPOINT_PAD,
    h: Math.abs(a.y - b.y) + 2 * CHECKPOINT_PAD,
  }));
}

export function createWorld(circuit) {
  return {
    classify(x, y, r) {
      if (bridgeStatus(circuit, { x, y }).fallen) return { type: 'void' };
      const d = distanceToWall(circuit, { x, y });
      if (d >= r) return { type: 'road' };
      const e = 0.5;
      let nx = distanceToWall(circuit, { x: x + e, y }) - distanceToWall(circuit, { x: x - e, y });
      let ny = distanceToWall(circuit, { x, y: y + e }) - distanceToWall(circuit, { x, y: y - e });
      const len = Math.hypot(nx, ny) || 1;
      nx /= len; ny /= len;
      return { type: 'wall', nx, ny, depth: r - d };
    },
  };
}

export function createGame({ keys = new Set(), startRaceNumber = 1, seed = Date.now(), onRaceEnd = null, onEvent = null } = {}) {
  const rng = mulberry32(seed >>> 0);
  const game = {
    raceNumber: startRaceNumber, time: 0, state: null, manager: null,
    cars: [], race: null, world: null, circuit: null, drivers: {}, human: null,
  };
  let steer = [];
  let throttle = [];

  function startRace(raceNumber, humanIds = [0]) {
    const circuit = circuitFor(raceNumber);
    game.raceNumber = raceNumber;
    game.circuit = circuit;
    game.world = createWorld(circuit);
    game.race = createRace({
      raceNumber, circuit: { ...circuit, checkpoints: checkpointRects(circuit) }, humans: humanIds.map((id, slot) => ({ slot, playerId: id })),
    });
    const ai = createAiField({ raceNumber, activeHumans: humanIds.length, line: circuit.racingLine, rng });
    game.cars = game.race.cars.map((rc, i) => {
      const slot = circuit.grid[i];
      return createCar({ id: rc.carId, x: slot.x, y: slot.y, heading: slot.heading });
    });
    game.drivers = {};
    ai.forEach((a, i) => { game.drivers[game.cars[i + humanIds.length].id] = a.driver; });
    game.humanCount = humanIds.length;
    game.humanIds = [...humanIds];
    steer = humanIds.map(() => 0); throttle = humanIds.map(() => 0);
    game.manager = new ObstacleManager({ zones: circuit.obstacleZones, rng });
    game.manager.startRace(raceNumber);
  }

  function endRace() {
    game.manager.clear();
    const results = getResults(game.race);
    if (onRaceEnd) { onRaceEnd(results); return; }
    startRace(results.advancing.length ? game.raceNumber + 1 : 1); // game over restarts at race 1
  }

  function update(dt) {
    game.time += dt;
    const inputs = {};
    for (let i = 0; i < game.humanCount; i++) {
      const ks = KEY_SETS[game.humanIds[i]] || KEY_SETS[i];
      steer[i] = stepSteering(steer[i], steerTarget(keys.has(ks.left), keys.has(ks.right)), dt);
      throttle[i] = stepThrottle(throttle[i], keys.has(ks.accelerate), dt);
      inputs[game.cars[i].id] = { steer: steer[i], throttle: throttle[i] };
    }
    const worldView = { obstacles: game.manager.obstacles };
    for (const car of game.cars) {
      const d = game.drivers[car.id];
      if (d && car.state === 'running') inputs[car.id] = d.update(car, dt, worldView);
    }
    const events = stepCars({ cars: game.cars, inputs, world: game.world, dt });
    const track = { centerline: game.circuit.racingLine, bridges: [], gate: null,
      get obstacles() { return game.manager.obstacles.map((o) => ({ x: o.x, y: o.y, r: o.radius ?? o.r ?? 0 })); } };
    for (const ev of events) {
      if (onEvent) onEvent(ev);
      if (ev.type !== 'destroyed') continue;
      const car = game.cars.find((c) => c.id === ev.carId);
      car.angle = car.heading;
      startRecovery(car, track, game.cars, game.time);
      car.recovery.screen = { W: FIELD_WIDTH, H: FIELD_HEIGHT };
    }
    for (const car of game.cars) {
      if (!isRecovering(car)) continue;
      updateRecovery(car, dt, game.cars);
      if (!car.recovery) { // helicopter done: drivable again
        car.heading = car.angle;
        car.state = 'running';
        car.controlLossTimer = 0;
      }
    }
    // Only active (running) cars can touch obstacles.
    const active = game.cars.filter((c) => c.state === 'running')
      .map((c) => ({ id: c.id, x: c.x, y: c.y, radius: CAR_RADIUS }));
    const obstacleEvents = game.manager.update(dt, active, createPhysicsAdapter(() => game.cars));
    if (onEvent) for (const ev of obstacleEvents) onEvent(ev);
    const positions = {};
    for (const c of game.cars) positions[c.id] = { x: c.x, y: c.y };
    updateRace(game.race, dt, positions);
    if (game.race.finished) endRace();
  }

  // Static scene (track, walls, bridges, gate) is drawn by the renderer from this frame.
  function frame() {
    return { circuit: game.circuit, gate: { open: false } };
  }

  // Dynamic entities, drawn by the renderer after the track and inside its transform.
  function drawEntities(ctx) {
    drawObstacles(ctx, game.manager.obstacles, game.time);
    game.cars.forEach((car, i) => {
      if (car.state !== 'running' || isRecovering(car)) return;
      ctx.save();
      ctx.translate(car.x, car.y);
      ctx.rotate(car.heading);
      ctx.fillStyle = COLOURS[i];
      ctx.fillRect(-CAR_RADIUS, -CAR_RADIUS * 0.6, CAR_RADIUS * 2, CAR_RADIUS * 1.2);
      ctx.restore();
    });
    for (const car of game.cars) drawRecovery(ctx, { ...car, color: COLOURS[game.cars.indexOf(car)] }, game.time);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`Race ${game.raceNumber}`, 12, 8);
  }

  startRace(startRaceNumber);
  return { game, update, frame, drawEntities, startRace };
}
