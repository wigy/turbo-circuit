// Between-races upgrade shop state machine. No DOM dependency.
import { KINDS, canBuy, buy } from './upgrades.js';

export const SHOP_TIMEOUT = 30; // seconds
// Selectable entries per panel: the three upgrade kinds, then Done.
export const ENTRIES = Object.freeze([...KINDS, 'done']);

export function createShop(upgradeState, playerIndexes) {
  return {
    upgrades: upgradeState,
    elapsed: 0,
    finished: false,
    panels: playerIndexes.slice(0, 3).map((playerIndex) => ({ playerIndex, selected: 0, done: false })),
  };
}

function panelFor(shop, playerIndex) {
  return shop.panels.find((p) => p.playerIndex === playerIndex) || null;
}

/** action: 'left' | 'right' | 'accelerate'. Returns true if anything changed. */
export function handleKey(shop, playerIndex, action) {
  if (shop.finished) return false;
  const panel = panelFor(shop, playerIndex);
  if (!panel || panel.done) return false;
  const n = ENTRIES.length;
  if (action === 'left') {
    panel.selected = (panel.selected + n - 1) % n;
    return true;
  }
  if (action === 'right') {
    panel.selected = (panel.selected + 1) % n;
    return true;
  }
  if (action === 'accelerate') {
    const entry = ENTRIES[panel.selected];
    if (entry === 'done') {
      panel.done = true;
      return true;
    }
    return buy(shop.upgrades, playerIndex, entry);
  }
  return false;
}

export function isBuyable(shop, playerIndex, kind) {
  return canBuy(shop.upgrades, playerIndex, kind);
}

export function tick(shop, dt) {
  if (shop.finished) return;
  shop.elapsed += dt;
  if (shop.elapsed >= SHOP_TIMEOUT) {
    shop.finished = true;
    for (const p of shop.panels) p.done = true;
  }
}

export function isDone(shop) {
  return shop.finished || shop.panels.every((p) => p.done);
}
