import { MAX_PLAYERS } from './constants.js';

export class Roster {
  constructor(count) {
    if (!Number.isInteger(count) || count < 1 || count > MAX_PLAYERS) {
      throw new Error(`Roster needs 1-${MAX_PLAYERS} players, got ${count}`);
    }
    this.players = Array.from({ length: count }, (_, id) => ({ id, active: true }));
  }

  activeIds() {
    return this.players.filter((p) => p.active).map((p) => p.id);
  }

  eliminate(id) {
    const p = this.players[id];
    if (!p) throw new Error(`Unknown player id ${id}`);
    p.active = false;
  }

  hasActive() {
    return this.players.some((p) => p.active);
  }

  /** @param {Object<number,'advance'|'eliminate'>} results */
  applyResults(results) {
    const active = this.activeIds();
    for (const id of active) {
      if (results[id] !== 'advance' && results[id] !== 'eliminate') {
        throw new Error(`Missing result for active player ${id}`);
      }
    }
    for (const id of active) {
      if (results[id] === 'eliminate') this.eliminate(id);
    }
  }
}
