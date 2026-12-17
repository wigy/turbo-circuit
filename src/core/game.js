import { STATES } from './state.js';

const CONFIRM_KEYS = ['Enter', ' ', 'Space'];
const PLAYER_KEYS = { 1: 1, 2: 2, 3: 3 };

export class Game {
  /** @param {{machine: import('./state.js').GameStateMachine, modules: {race, input, renderer, audio}, screens?: {onStateChange: Function}}} deps */
  constructor({ machine, modules, screens = null }) {
    this.machine = machine;
    this.modules = modules;
    this.screens = screens;
    this.onFinish = this.onFinish.bind(this);
    machine.onChange((state) => {
      this.modules.audio.onStateChange(state);
      if (this.screens) this.screens.onStateChange(this.snapshot());
    });
    if (this.screens) this.screens.onStateChange(this.snapshot());
  }

  snapshot() {
    return {
      state: this.machine.state,
      raceNumber: this.machine.raceNumber,
      roster: this.machine.roster,
    };
  }

  update(dt) {
    if (this.machine.state !== STATES.RACE) return;
    this.modules.input.poll();
    this.modules.race.update(dt);
  }

  render(alpha) {
    this.modules.renderer.render(this.snapshot(), alpha);
  }

  /** Called by the race module when the race ends. */
  onFinish(results) {
    if (this.machine.state !== STATES.RACE) return;
    this.machine.finishRace(results);
  }

  _startRace(descriptor) {
    this.modules.race.startRace(descriptor, this.onFinish);
  }

  handleKey(key) {
    const m = this.machine;
    const confirm = CONFIRM_KEYS.includes(key);
    switch (m.state) {
      case STATES.MENU:
        if (key in PLAYER_KEYS) {
          this.selectedPlayers = PLAYER_KEYS[key];
          if (this.screens) this.screens.onStateChange(this.snapshot(), this.selectedPlayers);
        } else if (confirm && this.selectedPlayers) {
          const count = this.selectedPlayers;
          this.selectedPlayers = 0;
          this._startRace(m.startGame(count));
        }
        break;
      case STATES.RESULTS:
        if (confirm) m.continueFromResults();
        break;
      case STATES.SHOP:
        if (confirm) this._startRace(m.finishShop());
        break;
      case STATES.GAME_OVER:
      case STATES.VICTORY:
        if (confirm) m.returnToMenu();
        break;
      default:
        break;
    }
  }
}
