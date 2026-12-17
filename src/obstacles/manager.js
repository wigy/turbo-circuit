import { spawnObstacles } from './spawner.js';

export class ObstacleManager {
  #zones;
  #rng;
  #obstacles = [];
  #nextId = 1;

  constructor({ zones, rng }) {
    this.#zones = zones;
    this.#rng = rng;
  }

  startRace(raceNumber) {
    const list = spawnObstacles(raceNumber, this.#zones, this.#rng, this.#nextId);
    this.#nextId += list.length;
    this.#obstacles = list;
  }

  get obstacles() {
    return this.#obstacles;
  }

  clear() {
    this.#obstacles = [];
  }
}
