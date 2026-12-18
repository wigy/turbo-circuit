import { circuitForRace } from '../circuits/index.js';
import { getCar, getStandings } from '../race/race.js';
import { theme } from './theme.js';

/**
 * Static frame for a race number (gate closed), or null when that race's circuit
 * is not available, so callers can skip drawing instead of throwing.
 */
export function frameForRace(race, lookup = circuitForRace) {
  try {
    const circuit = lookup(race);
    return circuit ? { circuit, gate: { open: false } } : null;
  } catch {
    return null;
  }
}

const PLAYER_COLORS = theme.playerColors;
const FALL_DURATION = 1; // seconds a car takes to shrink away off a bridge

function mapState(car, raceCar) {
  if (raceCar && raceCar.finishPlace != null) return 'finished';
  if (car.state === 'destroyed' || car.state === 'falling') return car.state;
  if (car.controlLossTimer > 0) return 'outOfControl';
  return 'normal';
}

/**
 * Maps one vehicle car (heading, state 'running'/'destroyed'/'driving') plus its
 * Race Management entry (carId, kind, gridIndex, lap from 0) to a render car.
 * Pure: neither input is modified.
 */
export function mapCar(car, raceCar, position) {
  const isHuman = !!raceCar && raceCar.kind === 'human';
  const slot = raceCar ? raceCar.gridIndex : 0;
  const rec = car.recovery;
  const out = {
    id: car.id,
    x: car.x,
    y: car.y,
    angle: car.heading ?? car.angle ?? 0,
    color: isHuman ? PLAYER_COLORS[slot] : theme.computerColors[slot % theme.computerColors.length],
    isHuman,
    playerIndex: isHuman ? slot : undefined,
    state: mapState(car, raceCar),
    lap: Math.min(3, (raceCar ? raceCar.lap : 0) + 1),
    position,
  };
  if (car.fallStart !== undefined) out.fallStart = car.fallStart;
  if (rec) {
    // The replacement car is carried by the helicopter: hidden until dropped.
    if (rec.phase === 'wait') {
      out.angle = car.angle ?? out.angle;
      out.state = 'destroyed';
    } else if (rec.phase === 'flyIn') {
      out.hidden = true;
    } else if (rec.target) {
      out.x = rec.target.x;
      out.y = rec.target.y;
      out.angle = rec.target.angle;
      out.state = 'normal';
    }
  }
  return out;
}

/**
 * Builds a render frame from game state.
 * { circuit, race (Race Management object), cars (vehicle cars), hazards, wrenches,
 *   wrenchCounts ({[playerId]: n}), gateOpen, elapsed }
 * Computes position from getStandings and maps names (heading->angle, kind->isHuman,
 * gridIndex->playerIndex, lap+1, 'running'->'normal'). Inputs are not modified.
 */
export function frameFromRace({ circuit, race, cars = [], hazards = [], wrenches, wrenchCounts = {}, gateOpen = false, elapsed = 0, helicopterPose } = {}) {
  const onTrack = (wrenches ?? (race && race.wrenches) ?? []).filter((w) => !w.taken);
  const order = race ? getStandings(race) : [];
  const mapped = cars.map((car) => {
    const raceCar = race ? getCar(race, car.id) : null;
    const idx = order.indexOf(car.id);
    const m = mapCar(car, raceCar, idx >= 0 ? idx + 1 : undefined);
    if (raceCar && raceCar.kind === 'human') m.wrenches = wrenchCounts[raceCar.playerId] ?? 0;
    return m;
  });
  const helicopters = [];
  for (const car of cars) {
    const rec = car.recovery;
    if (!rec || rec.phase === 'wait' || !helicopterPose) continue;
    const p = helicopterPose(car, rec.t);
    helicopters.push({ x: p.x, y: p.y, carId: car.id, phase: rec.phase, ...(p.scale !== undefined && { scale: p.scale }) });
  }
  const first = mapped.find((c) => c.isHuman);
  return {
    circuit,
    gate: { open: !!gateOpen },
    time: elapsed,
    cars: mapped,
    hazards: hazards.map((h) => ({ type: h.type ?? h.kind, x: h.x, y: h.y, radius: h.radius ?? h.r })),
    wrenches: onTrack.map((w) => ({ x: w.x, y: w.y })),
    helicopters,
    race: { number: race ? race.raceNumber : 1, totalLaps: race ? race.totalLaps : 3, elapsed },
    lap: first ? first.lap : 1,
    position: first ? first.position : undefined,
  };
}
