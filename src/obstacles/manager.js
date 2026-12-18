import { spawnObstacles } from './spawner.js';
import { findContacts } from './contact.js';
import { updateTornado } from './tornado.js';

// Race-loop integration contract (no game loop exists yet; the loop owner wires this):
//   race start: manager.startRace(raceNumber)
//   each frame, after car physics: manager.update(dt, activeCars, createPhysicsAdapter(getCars))
//   draw: drawObstacles(ctx, manager.obstacles, time) after the track, before the cars
//   race end: manager.clear()
// ObstacleManager is the single contact/control-loss path (oil 1.2 s, tornado 1.8 s,
// tornado also costs 40% speed via vehicle loseControl). Do NOT also pass obstacles
// to stepCars (vehicle/hazards.js applyObstacles), or contacts would trigger twice.
export const DURATIONS = { oil: 1.2, tornado: 1.8 }; // seconds of lost control
export const COOLDOWN = 0.5; // s after the effect ends, per car and obstacle

export class ObstacleManager {
  #zones;
  #rng;
  #obstacles = [];
  #nextId = 1;
  #time = 0;
  #cooldowns = new Map(); // "carId|obstacleId" -> time until which contact is ignored
  #controlEnd = new Map(); // carId -> time when the latest requested loss ends

  constructor({ zones, rng }) {
    this.#zones = zones;
    this.#rng = rng;
  }

  startRace(raceNumber) {
    const list = spawnObstacles(raceNumber, this.#zones, this.#rng, this.#nextId);
    this.#nextId += list.length;
    this.#obstacles = list;
    this.#reset();
  }

  get obstacles() {
    return this.#obstacles;
  }

  // `cars`: active cars only ({ id, x, y, radius }).
  // Returns the events physics reported for new control losses (e.g. controlLost).
  update(dt, cars, physics) {
    const events = [];
    this.#time += dt;
    for (const o of this.#obstacles) updateTornado(o, dt, this.#zones, this.#rng);
    for (const [key, until] of this.#cooldowns) if (until <= this.#time) this.#cooldowns.delete(key);

    for (const { car, obstacle } of findContacts(this.#obstacles, cars)) {
      const key = `${car.id}|${obstacle.id}`;
      if (this.#cooldowns.has(key)) continue;
      const duration = DURATIONS[obstacle.type];
      this.#cooldowns.set(key, this.#time + duration + COOLDOWN);
      const remaining = Math.max(0, (this.#controlEnd.get(car.id) ?? 0) - this.#time);
      if (duration <= remaining) continue; // already out of control for longer
      this.#controlEnd.set(car.id, this.#time + duration);
      const ev = physics.loseControl(car.id, { duration, source: obstacle.type });
      if (ev) events.push(ev);
    }
    return events;
  }

  clear() {
    this.#obstacles = [];
    this.#reset();
  }

  #reset() {
    this.#cooldowns.clear();
    this.#controlEnd.clear();
  }
}
