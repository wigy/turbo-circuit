import { STATES } from '../core/state.js';
import { renderShop } from '../../js/shopView.js';
import { KEY_SETS } from '../input/keysets.js';
import { theme } from '../render/theme.js';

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

const KEY_LABELS = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓' };
const keyLabel = (code) => KEY_LABELS[code] || String(code).replace(/^Key/, '');

/** Key hint text for a player slot, built from KEY_SETS. */
export function formatKeyHint(index) {
  const k = KEY_SETS[index];
  return `${keyLabel(k.left)} / ${keyLabel(k.right)} steer, ${keyLabel(k.accelerate)} accelerate`;
}

const playerColor = (i) => theme.playerColors[i % theme.playerColors.length];

function make(doc, tag, cls, text) {
  const e = doc.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function fill(doc, el, heading, parts = [], headingClass = 'heading') {
  el.textContent = '';
  const panel = make(doc, 'div', 'panel');
  panel.appendChild(make(doc, 'h2', headingClass, heading));
  for (const p of parts) panel.appendChild(p);
  el.appendChild(panel);
  return panel;
}

export function buildMenu(doc, el, selected = 0) {
  const panel = fill(doc, el, 'TURBO CIRCUIT', [make(doc, 'p', 'hint', formatMenu(0).split(',')[0])], 'logo');
  const chips = make(doc, 'div', 'chips');
  KEY_SETS.forEach((_, i) => {
    const chip = make(doc, 'div', 'chip' + (selected === i + 1 ? ' selected' : ''));
    chip.appendChild(make(doc, 'span', 'chip-count', `${i + 1}`));
    chip.appendChild(make(doc, 'span', 'chip-label', i ? 'players' : 'player'));
    chips.appendChild(chip);
  });
  panel.appendChild(chips);
  const keys = make(doc, 'div', 'key-hints');
  KEY_SETS.forEach((_, i) => {
    const row = make(doc, 'div', 'row');
    const chip = make(doc, 'span', 'player-chip', `P${i + 1}`);
    chip.style.background = playerColor(i);
    row.appendChild(chip);
    row.appendChild(make(doc, 'span', 'name', formatKeyHint(i)));
    keys.appendChild(row);
  });
  panel.appendChild(keys);
  if (selected) panel.appendChild(make(doc, 'p', 'hint', `Players: ${selected}`));
  panel.appendChild(make(doc, 'p', 'prompt', 'Press Enter'));
}

export function buildResults(doc, el, raceNumber, raceIds, roster) {
  const rows = make(doc, 'ul', 'rows');
  for (const id of raceIds) {
    const adv = roster.players[id].active;
    const row = make(doc, 'li', 'row');
    const chip = make(doc, 'span', 'player-chip', `P${id + 1}`);
    chip.style.background = playerColor(id);
    row.appendChild(chip);
    row.appendChild(make(doc, 'span', 'name', `Player ${id + 1}`));
    row.appendChild(make(doc, 'span', 'badge ' + (adv ? 'badge-advance' : 'badge-eliminated'), adv ? 'advances' : 'eliminated'));
    rows.appendChild(row);
  }
  fill(doc, el, `Race ${raceNumber} results`, [rows]).appendChild(make(doc, 'p', 'prompt', 'Press Enter'));
}

function buildMessage(doc, el, text) {
  const [heading, ...lines] = text.split('\n');
  const prompt = lines.pop();
  const panel = fill(doc, el, heading, lines.map((l) => make(doc, 'p', 'hint', l)));
  panel.appendChild(make(doc, 'p', 'prompt', prompt.startsWith('Press') ? prompt : 'Press Enter'));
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
      const doc = this.doc;
      if (s === STATES.MENU) buildMenu(doc, el, selected);
      else if (s === STATES.RESULTS) buildResults(doc, el, raceNumber, this.raceIds, roster);
      else if (s === STATES.SHOP) el.textContent = '';
      else if (s === STATES.GAME_OVER) buildMessage(doc, el, formatGameOver(raceNumber));
      else buildMessage(doc, el, formatVictory());
    }
  }
}
