import { spawnObstacles } from './spawner.js';
import { findContacts } from './contact.js';
import { updateTornado } from './tornado.js';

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
  update(dt, cars, physics) {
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
      physics.loseControl(car.id, { duration, source: obstacle.type });
    }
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
