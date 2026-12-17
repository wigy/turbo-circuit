/** Playable race, input, renderer and audio modules wired to the game core. */
import { CIRCUITS } from '../circuits/index.js';
import { distanceToWall, surfaceAt } from '../circuits/geometry.js';
import { createCar, stepCars, respawnCar } from '../vehicle/index.js';
import { CAR_RADIUS, DEFAULT_STATS } from '../vehicle/constants.js';
import { createDriver } from '../ai/driver.js';
import { skillForRace } from '../ai/difficulty.js';
import { createRace, updateRace, getResults } from '../race/race.js';
import { KEY_SETS } from '../input/keysets.js';
import { steerTarget, stepSteering, stepThrottle } from '../input/smoothing.js';
import { applyUpgrades } from '../../js/upgrades.js';
import { wrenchHudText, drawWrenches } from '../../js/wrenches.js';

const RESPAWN_SECONDS = 2.5;
const SURFACE_COLORS = { asphalt: '#555a66', grass: '#2f8f3a', sand: '#d8c27a', gravel: '#8a8a8a' };
const CAR_COLORS = ['#ff4040', '#40a0ff', '#ffd040', '#c0c0c0'];

function makeWorld(circuit) {
  return {
    classify(x, y, r) {
      const p = { x, y };
      const d = distanceToWall(circuit, p);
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

/** @param {{machine: import('../core/state.js').GameStateMachine, canvas: HTMLCanvasElement, win?: Window}} deps */
export function createLiveModules({ machine, canvas, win = window }) {
  const down = new Set();
  win.addEventListener('keydown', (e) => down.add(e.code));
  win.addEventListener('keyup', (e) => down.delete(e.code));

  let live = null; // current race session
  const smooth = [0, 1, 2].map(() => ({ steer: 0, throttle: 0 }));

  const race = {
    startRace(desc, onFinish) {
      const circuit = CIRCUITS[(typeof desc.circuit === 'number' ? desc.circuit : 0) % CIRCUITS.length];
      const humans = desc.humanIds.map((id) => ({ slot: id, playerId: id }));
      const state = createRace({ raceNumber: desc.raceNumber, circuit, humans });
      const cars = state.cars.map((rc) => {
        const g = circuit.grid[rc.gridIndex];
        const stats = rc.kind === 'human'
          ? applyUpgrades(DEFAULT_STATS, machine.upgrades.players[rc.playerId].levels)
          : DEFAULT_STATS;
        const car = createCar({ id: rc.carId, x: g.x, y: g.y, heading: g.heading, stats });
        car.respawnTimer = 0;
        return car;
      });
      const drivers = {};
      for (const rc of state.cars) {
        if (rc.kind === 'computer') drivers[rc.carId] = createDriver({ line: circuit.racingLine, skill: skillForRace(desc.raceNumber) });
      }
      for (const s of smooth) { s.steer = 0; s.throttle = 0; }
      live = { circuit, state, cars, drivers, world: makeWorld(circuit), onFinish, done: false };
    },
    update(dt) {
      if (!live || live.done) return;
      const { state, cars, drivers, world, circuit } = live;
      const inputs = {};
      for (const rc of state.cars) {
        if (rc.kind === 'human') {
          const keys = KEY_SETS[rc.playerId];
          const s = smooth[rc.playerId];
          s.steer = stepSteering(s.steer, steerTarget(down.has(keys.left), down.has(keys.right)), dt);
          s.throttle = stepThrottle(s.throttle, down.has(keys.accelerate), dt);
          inputs[rc.carId] = { steer: s.steer, throttle: s.throttle };
        } else {
          const car = cars.find((c) => c.id === rc.carId);
          inputs[rc.carId] = drivers[rc.carId].update(car, dt, {});
        }
      }
      stepCars({ cars, inputs, world, dt });
      for (const car of cars) {
        if (car.state === 'destroyed') {
          car.respawnTimer += dt;
          if (car.respawnTimer >= RESPAWN_SECONDS) {
            const g = circuit.grid[state.cars.find((c) => c.carId === car.id).gridIndex];
            respawnCar(car, g);
            car.respawnTimer = 0;
          }
        }
      }
      const positions = {};
      for (const car of cars) positions[car.id] = { x: car.x, y: car.y, destroyed: car.state === 'destroyed' };
      updateRace(state, dt, positions, machine.upgrades);
      if (state.finished) {
        live.done = true;
        const res = getResults(state);
        const out = {};
        for (const p of res.players) out[p.playerId] = p.advanced ? 'advance' : 'eliminate';
        live.onFinish(out);
      }
    },
  };

  const input = { poll() {} };

  const ctx = canvas.getContext('2d');
  const renderer = {
    render() {
      if (!live) return;
      const { circuit, cars, state } = live;
      canvas.width = circuit.width;
      canvas.height = circuit.height;
      ctx.fillStyle = SURFACE_COLORS.grass;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      for (const s of circuit.surfaces) {
        ctx.fillStyle = SURFACE_COLORS[s.type] || SURFACE_COLORS.grass;
        ctx.beginPath();
        s.polygon.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      for (const w of circuit.walls) {
        ctx.beginPath();
        w.points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        if (w.closed) ctx.closePath();
        ctx.stroke();
      }
      drawWrenches(ctx, state.wrenches);
      cars.forEach((car, i) => {
        if (car.state === 'destroyed') return;
        ctx.save();
        ctx.translate(car.x, car.y);
        ctx.rotate(car.heading);
        ctx.fillStyle = CAR_COLORS[i];
        ctx.fillRect(-CAR_RADIUS, -CAR_RADIUS / 2, CAR_RADIUS * 2, CAR_RADIUS);
        ctx.restore();
      });
      ctx.fillStyle = '#fff';
      ctx.font = '20px monospace';
      state.cars.filter((c) => c.kind === 'human').forEach((c) => {
        ctx.fillText(`P${c.playerId + 1} ${wrenchHudText(machine.upgrades, c.playerId)}`, 16 + c.playerId * 220, 28);
      });
    },
  };

  return { race, input, renderer, audio: { onStateChange() {} } };
}
