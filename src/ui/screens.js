import { STATES } from '../core/state.js';
import { renderShop } from '../../js/shopView.js';

const OVERLAY_IDS = {
  [STATES.MENU]: 'screen-menu',
  [STATES.RESULTS]: 'screen-results',
  [STATES.SHOP]: 'screen-shop',
  [STATES.GAME_OVER]: 'screen-gameover',
  [STATES.VICTORY]: 'screen-victory',
};

export function formatMenu(selected = 0) {
  const base = 'Choose 1 to 3 players, then press Enter';
  return selected ? `${base}\nPlayers: ${selected}` : base;
}

/** Results lines: needs which players raced this race, so takes ids explicitly. */
export function formatRaceResults(raceNumber, raceIds, roster) {
  const lines = [`Race ${raceNumber} results`];
  for (const id of raceIds) {
    const p = roster.players[id];
    lines.push(`Player ${id + 1}: ${p.active ? 'advances' : 'eliminated'}`);
  }
  return lines.join('\n');
}

export const formatGameOver = (raceNumber) => `Game over\nYou reached race ${raceNumber}\nPress Enter for the menu`;
export const formatVictory = () => 'Victory! You beat race 85\nPress Enter for the menu';

/** DOM glue: shows the overlay for the state and fills its text from the formatters. */
export class Screens {
  constructor(doc = document) {
    this.doc = doc;
    this.raceIds = [];
  }

  onShopChange(shop) {
    const el = this.doc.getElementById(OVERLAY_IDS[STATES.SHOP]);
    if (el && shop) renderShop(el, shop, this.doc);
  }

  onStateChange({ state, raceNumber, roster }, selected = 0) {
    if (state === STATES.RACE) this.raceIds = roster.activeIds();
    for (const [s, id] of Object.entries(OVERLAY_IDS)) {
      const el = this.doc.getElementById(id);
      if (!el) continue;
      el.hidden = s !== state;
      if (s !== state) continue;
      el.textContent = {
        [STATES.MENU]: () => formatMenu(selected),
        [STATES.RESULTS]: () => formatRaceResults(raceNumber, this.raceIds, roster),
        [STATES.SHOP]: () => '',
        [STATES.GAME_OVER]: () => formatGameOver(raceNumber),
        [STATES.VICTORY]: formatVictory,
      }[s]();
    }
  }
}
