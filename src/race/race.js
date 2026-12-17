/*
 * Race Management API (pure data module; the game core polls it, no events).
 *
 *   createRace({ raceNumber, circuit, humans }) -> race
 *   updateRace(race, dt, positions, upgradeState?)  advance one tick (collects wrenches when upgradeState given; pass the game-level
 *   GameStateMachine.upgrades, which is indexed by player id (human cars need a numeric playerId)); no-op once race.finished
 *   getStandings(race) -> [carId...] live order
 *   getResults(race)   -> results, only valid when race.finished (throws otherwise)
 *
 * Readable race state: raceNumber, circuitId, totalLaps, time, finished,
 *   endTime (set when finished), finishOrder [carId...], and per car:
 *   carId, kind ('human'|'computer'), playerId, gridIndex, lap,
 *   nextCheckpoint, finishTime, finishPlace (1..4 or null).
 *
 * The race ends when the last computer car finishes, or when the
 * RACE_TIME_LIMIT (5 minutes) is reached. A human advances iff they finished
 * ahead of the last computer car; unfinished computer cars at the time limit
 * count as behind every finished human. Unfinished humans are eliminated.
 * results: { raceNumber, circuitId, finishOrder, players: [{ playerId, slot,
 *   carId, place, advanced }], advancing, eliminated, gameWon }
 * gameWon: raceNumber === FINAL_RACE and at least one human advanced.
 */
import { placeWrenches, collectWrenches, PICKUP_RADIUS, WRENCHES_PER_RACE } from '../../js/wrenches.js';

export const FINAL_RACE = 85;
export const RACE_TIME_LIMIT = 300;
const TOTAL_LAPS = 3;
const CARS = 4;

export function createRace({ raceNumber, circuit, humans } = {}) {
  if (!Number.isInteger(raceNumber) || raceNumber < 1) throw new Error('raceNumber must be an integer >= 1');
  if (!circuit || !Array.isArray(circuit.grid) || circuit.grid.length < CARS) throw new Error('circuit needs at least 4 grid points');
  if (!Array.isArray(circuit.checkpoints) || circuit.checkpoints.length < 2) throw new Error('circuit needs at least 2 checkpoints');
  if (!Array.isArray(humans) || humans.length < 1 || humans.length > 3) throw new Error('1 to 3 humans required');
  const used = new Set();
  for (const h of humans) {
    if (!h || !Number.isInteger(h.slot) || h.slot < 0 || h.slot > 2) throw new Error('slot must be 0..2');
    if (used.has(h.slot)) throw new Error('duplicate slot ' + h.slot);
    used.add(h.slot);
  }
  const cars = [];
  for (let i = 0; i < CARS; i++) {
    const human = humans.find((h) => h.slot === i);
    cars.push({
      carId: human ? `h${i}` : `c${i}`,
      kind: human ? 'human' : 'computer',
      playerId: human ? human.playerId : null,
      gridIndex: i,
      nextCheckpoint: 1,
      lap: 0,
      finishTime: null,
      finishPlace: null,
    });
  }
  const line = circuit.racingLine;
  if (!Array.isArray(line) || line.length < 2) throw new Error('circuit needs a racingLine of at least 2 points');
  // Prefer the circuit's wrenchSpawns (kept off bridges); spread WRENCHES_PER_RACE evenly over them.
  const spawns = circuit.wrenchSpawns;
  const wrenches = Array.isArray(spawns) && spawns.length >= WRENCHES_PER_RACE
    ? Array.from({ length: WRENCHES_PER_RACE }, (_, i) => {
      const s = spawns[Math.floor((i * spawns.length) / WRENCHES_PER_RACE)];
      return { x: s.x, y: s.y, taken: false };
    })
    : placeWrenches(line, WRENCHES_PER_RACE);
  return { raceNumber, circuitId: circuit.id, circuit, totalLaps: TOTAL_LAPS, time: 0, finished: false, cars, finishOrder: [], wrenches };
}

export function getCar(race, carId) {
  return race.cars.find((c) => c.carId === carId) || null;
}

function inside(cp, p) {
  return p.x >= cp.x && p.x <= cp.x + cp.w && p.y >= cp.y && p.y <= cp.y + cp.h;
}

export function updateRace(race, dt, positions, upgradeState) {
  if (race.finished) return race;
  race.time += dt;
  race.lastPositions = { ...race.lastPositions, ...positions };
  if (upgradeState) {
    // positions[carId] may carry `destroyed: true`; destroyed cars collect nothing.
    const cars = race.cars.filter((c) => positions && positions[c.carId]).map((c) => ({
      kind: c.kind,
      playerIndex: c.playerId,
      x: positions[c.carId].x,
      y: positions[c.carId].y,
      state: positions[c.carId].destroyed ? 'destroyed' : undefined,
    }));
    collectWrenches(race.wrenches, cars, PICKUP_RADIUS, upgradeState);
  }
  const cps = race.circuit.checkpoints;
  const newlyFinished = [];
  for (const car of race.cars) {
    if (car.finishPlace !== null) continue;
    const p = positions && positions[car.carId];
    if (!p) continue;
    if (!inside(cps[car.nextCheckpoint], p)) continue;
    if (car.nextCheckpoint === 0) {
      car.lap += 1;
      car.nextCheckpoint = 1;
      if (car.lap >= TOTAL_LAPS) newlyFinished.push(car);
    } else {
      car.nextCheckpoint = (car.nextCheckpoint + 1) % cps.length;
    }
  }
  newlyFinished.sort((a, b) => a.gridIndex - b.gridIndex);
  for (const car of newlyFinished) {
    car.finishTime = race.time;
    race.finishOrder.push(car.carId);
    car.finishPlace = race.finishOrder.length;
  }
  const computers = race.cars.filter((c) => c.kind === 'computer');
  if (computers.every((c) => c.finishPlace !== null) || race.time >= RACE_TIME_LIMIT) {
    race.finished = true;
    race.endTime = race.time;
  }
  return race;
}

export function getResults(race) {
  if (!race.finished) throw new Error('race is not finished');
  const computers = race.cars.filter((c) => c.kind === 'computer');
  // An unfinished computer car (time limit) is behind every finished human.
  const lastComputer = Math.max(...computers.map((c) => (c.finishPlace === null ? Infinity : c.finishPlace)));
  const players = race.cars.filter((c) => c.kind === 'human').map((c) => ({
    playerId: c.playerId,
    slot: c.gridIndex,
    carId: c.carId,
    place: c.finishPlace,
    advanced: c.finishPlace !== null && c.finishPlace < lastComputer,
  }));
  return {
    raceNumber: race.raceNumber,
    circuitId: race.circuitId,
    finishOrder: [...race.finishOrder],
    players,
    advancing: players.filter((p) => p.advanced).map((p) => p.playerId),
    eliminated: players.filter((p) => !p.advanced).map((p) => p.playerId),
    gameWon: race.raceNumber === FINAL_RACE && players.some((p) => p.advanced),
  };
}

export function getStandings(race) {
  const cps = race.circuit.checkpoints;
  const dist = (car) => {
    const p = race.lastPositions && race.lastPositions[car.carId];
    return p ? centreDist(cps[car.nextCheckpoint], p) : Infinity;
  };
  // nextCheckpoint 0 means all others are passed: the most progress within a lap
  const prog = (car) => (car.nextCheckpoint === 0 ? cps.length : car.nextCheckpoint);
  const finished = race.finishOrder.map((id) => getCar(race, id));
  const rest = race.cars.filter((c) => c.finishPlace === null).sort((a, b) =>
    b.lap - a.lap || prog(b) - prog(a) || cmp(dist(a), dist(b)) || a.gridIndex - b.gridIndex);
  return [...finished, ...rest].map((c) => c.carId);
}

function centreDist(cp, p) {
  return Math.hypot(p.x - (cp.x + cp.w / 2), p.y - (cp.y + cp.h / 2));
}

function cmp(a, b) {
  return a === b ? 0 : a < b ? -1 : 1;
}
