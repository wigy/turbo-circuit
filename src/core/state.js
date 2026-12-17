import { FINAL_RACE, MAX_PLAYERS, circuitFor } from './constants.js';
import { Roster } from './roster.js';
import { createUpgradeState } from '../../js/upgrades.js';

export const STATES = Object.freeze({
  MENU: 'MENU',
  RACE: 'RACE',
  RESULTS: 'RESULTS',
  SHOP: 'SHOP',
  GAME_OVER: 'GAME_OVER',
  VICTORY: 'VICTORY',
});

/**
 * @typedef {Object} RaceDescriptor
 * @property {number} raceNumber
 * @property {number|string} circuit
 * @property {number[]} humanIds
 */

/**
 * Race module contract.
 * @typedef {Object} RaceModule
 * @property {(desc: RaceDescriptor) => void} startRace
 * @property {(dt: number) => void} update
 * @property {(results: Object<number,'advance'|'eliminate'>) => void} onFinish
 *   callback invoked by the race module when the race ends
 */

export class GameStateMachine {
  constructor() {
    this.state = STATES.MENU;
    this.raceNumber = 0;
    this.roster = null;
    // Game-level wrench/upgrade state, indexed by player id. Created at game
    // start, reset at game over (and when returning to the menu).
    this.upgrades = null;
    this._listeners = [];
  }

  onChange(listener) {
    this._listeners.push(listener);
    return () => {
      this._listeners = this._listeners.filter((l) => l !== listener);
    };
  }

  _require(call, ...allowed) {
    if (!allowed.includes(this.state)) {
      throw new Error(`Invalid call ${call}() in state ${this.state}`);
    }
  }

  _set(next) {
    const old = this.state;
    this.state = next;
    for (const l of [...this._listeners]) l(next, old);
  }

  _descriptor() {
    return {
      raceNumber: this.raceNumber,
      circuit: circuitFor(this.raceNumber),
      humanIds: this.roster.activeIds(),
    };
  }

  startGame(playerCount) {
    this._require('startGame', STATES.MENU);
    const roster = new Roster(playerCount);
    this.roster = roster;
    this.upgrades = createUpgradeState(MAX_PLAYERS);
    this.raceNumber = 1;
    this._set(STATES.RACE);
    return this._descriptor();
  }

  finishRace(results) {
    this._require('finishRace', STATES.RACE);
    this.roster.applyResults(results);
    let next;
    if (!this.roster.hasActive()) next = STATES.GAME_OVER;
    else next = this.raceNumber === FINAL_RACE ? STATES.VICTORY : STATES.RESULTS;
    if (next === STATES.GAME_OVER) this.upgrades = createUpgradeState(MAX_PLAYERS);
    this._set(next);
    return this.state;
  }

  continueFromResults() {
    this._require('continueFromResults', STATES.RESULTS);
    this._set(STATES.SHOP);
  }

  finishShop() {
    this._require('finishShop', STATES.SHOP);
    this.raceNumber += 1;
    this._set(STATES.RACE);
    return this._descriptor();
  }

  returnToMenu() {
    this._require('returnToMenu', STATES.GAME_OVER, STATES.VICTORY);
    this.upgrades = null;
    this._set(STATES.MENU);
  }
}
