import { STATES } from './state.js';
import { createShop, handleKey as shopKey, tick as shopTick, isDone as shopDone } from '../../js/shop.js';
import { KEY_SETS } from '../input/keysets.js';

const CONFIRM_KEYS = ['Enter', ' ', 'Space'];
const PLAYER_KEYS = { 1: 1, 2: 2, 3: 3 };

export class Game {
  /** @param {{machine: import('./state.js').GameStateMachine, modules: {race, input, renderer, audio}, screens?: {onStateChange: Function}}} deps */
  constructor({ machine, modules, screens = null }) {
    this.machine = machine;
    this.modules = modules;
    this.screens = screens;
    this.onFinish = this.onFinish.bind(this);
    this.shop = null;
    machine.onChange((state) => {
      this.shop = state === STATES.SHOP ? createShop(this.machine.upgrades, this.machine.roster.activeIds()) : null;
      this.modules.audio.onStateChange(state);
      if (this.screens) {
        this.screens.onStateChange(this.snapshot());
        if (this.shop && this.screens.onShopChange) this.screens.onShopChange(this.shop);
      }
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
    if (this.machine.state === STATES.SHOP && this.shop) {
      shopTick(this.shop, dt);
      this._afterShopChange();
      return;
    }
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

  _afterShopChange() {
    if (this.screens && this.screens.onShopChange) this.screens.onShopChange(this.shop);
    if (this.shop && shopDone(this.shop)) this._startRace(this.machine.finishShop());
  }

  /** Physical key code (KeyboardEvent.code); drives the shop with each player's Driver Input keys. */
  handleCode(code, repeat = false) {
    if (repeat || this.machine.state !== STATES.SHOP || !this.shop) return;
    for (const panel of this.shop.panels) {
      const keys = KEY_SETS[panel.playerIndex];
      const action = code === keys.left ? 'left' : code === keys.right ? 'right' : code === keys.accelerate ? 'accelerate' : null;
      if (action) {
        shopKey(this.shop, panel.playerIndex, action);
        this._afterShopChange();
        return;
      }
    }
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
      case STATES.GAME_OVER:
      case STATES.VICTORY:
        if (confirm) m.returnToMenu();
        break;
      default:
        break;
    }
  }
}
