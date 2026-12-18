// DOM overlay rendering for the shop. Text building is pure and testable.
import { ENTRIES, SHOP_TIMEOUT, isBuyable } from './shop.js';
import { MAX_LEVEL, WRENCH_COST } from './upgrades.js';

const LABELS = { traction: 'Traction', acceleration: 'Acceleration', topSpeed: 'Top speed', done: 'Done' };

/** Pure description of one panel: [{label, text, selected, disabled}] etc. */
export function describePanel(shop, panel) {
  const p = shop.upgrades.players[panel.playerIndex];
  return {
    title: `Player ${panel.playerIndex + 1}`,
    wrenches: `Wrenches: ${p.wrenches}`,
    done: panel.done,
    items: ENTRIES.map((entry, i) => {
      const isDoneEntry = entry === 'done';
      return {
        entry,
        text: isDoneEntry ? (panel.done ? 'Done ✓' : 'Done') : `${LABELS[entry]} ${p.levels[entry]}/${MAX_LEVEL}`,
        selected: i === panel.selected && !panel.done,
        disabled: !isDoneEntry && !isBuyable(shop, panel.playerIndex, entry),
      };
    }),
  };
}

export function shopHeading(shop) {
  const left = Math.max(0, Math.ceil(SHOP_TIMEOUT - shop.elapsed));
  return `Upgrade shop (${WRENCH_COST} wrenches each) - ${left}s`;
}

/** Fill the container element with the shop's panels. */
export function renderShop(el, shop, doc = el.ownerDocument) {
  el.textContent = '';
  const panelEl = doc.createElement('div');
  panelEl.className = 'panel';
  const h = doc.createElement('h2');
  h.className = 'heading shop-heading';
  h.textContent = shopHeading(shop);
  panelEl.appendChild(h);
  const row = doc.createElement('div');
  row.className = 'shop-panels';
  for (const panel of shop.panels) {
    const d = describePanel(shop, panel);
    const box = doc.createElement('div');
    box.className = 'shop-panel';
    const t = doc.createElement('div');
    t.className = 'shop-title';
    t.textContent = `${d.title} - ${d.wrenches}`;
    box.appendChild(t);
    for (const item of d.items) {
      const li = doc.createElement('div');
      li.className = 'shop-item' + (item.selected ? ' selected' : '') + (item.disabled ? ' disabled' : '');
      li.textContent = item.text;
      box.appendChild(li);
    }
    row.appendChild(box);
  }
  panelEl.appendChild(row);
  el.appendChild(panelEl);
}
