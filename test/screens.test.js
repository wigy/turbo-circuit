import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatRaceResults, formatGameOver, formatMenu } from '../src/ui/screens.js';
import { Roster } from '../src/core/roster.js';

test('results lists advancing and eliminated players', () => {
  const roster = new Roster(3);
  roster.applyResults({ 0: 'advance', 1: 'eliminate', 2: 'advance' });
  const text = formatRaceResults(4, [0, 1, 2], roster);
  assert.match(text, /Race 4/);
  assert.match(text, /Player 1: advances/);
  assert.match(text, /Player 2: eliminated/);
  assert.match(text, /Player 3: advances/);
});

test('menu and game over text', () => {
  assert.match(formatMenu(), /1 to 3 players/);
  assert.match(formatGameOver(7), /race 7/);
});

import { Screens, buildMenu, formatKeyHint } from '../src/ui/screens.js';
import { STATES } from '../src/core/state.js';
import { KEY_SETS } from '../src/input/keysets.js';
import { isDebugMode, applyDebugLink } from '../src/ui/debug.js';
import { palette } from '../src/render/theme.js';
import { readFileSync } from 'node:fs';

class FakeEl {
  constructor(tag) { this.tag = tag; this.children = []; this.style = {}; this.className = ''; this.textContent = ''; this.hidden = false; }
  appendChild(c) { this.children.push(c); return c; }
  all(pred, out = []) { if (pred(this)) out.push(this); this.children.forEach((c) => c.all(pred, out)); return out; }
  text() { return this.textContent + this.children.map((c) => c.text()).join(' '); }
}
const makeDoc = () => {
  const els = {};
  return { els, createElement: (t) => new FakeEl(t), getElementById: (id) => (els[id] ||= new FakeEl('div')) };
};
const cls = (root, c) => root.all((e) => e.className.split(' ').includes(c));

test('screens show/hide per state and results markup has classes', () => {
  const doc = makeDoc();
  const screens = new Screens(doc);
  const roster = new Roster(2);
  screens.onStateChange({ state: STATES.RACE, raceNumber: 3, roster });
  roster.applyResults({ 0: 'advance', 1: 'eliminate' });
  screens.onStateChange({ state: STATES.RESULTS, raceNumber: 3, roster });
  assert.equal(doc.els['screen-results'].hidden, false);
  assert.equal(doc.els['screen-menu'].hidden, true);
  const r = doc.els['screen-results'];
  assert.equal(cls(r, 'panel').length, 1);
  assert.equal(cls(r, 'badge-advance')[0].textContent, 'advances');
  assert.equal(cls(r, 'badge-eliminated')[0].textContent, 'eliminated');
  assert.equal(cls(r, 'prompt').length, 1);
  assert.match(r.text(), /Race 3 results/);
});

test('menu highlights the chosen count and key hints come from KEY_SETS', () => {
  const doc = makeDoc();
  const el = doc.getElementById('screen-menu');
  buildMenu(doc, el, 2);
  const chips = cls(el, 'chip');
  assert.equal(chips.length, 3);
  assert.deepEqual(chips.map((c) => c.className.includes('selected')), [false, true, false]);
  assert.match(el.text(), /TURBO CIRCUIT/);
  const text = el.text();
  KEY_SETS.forEach((_, i) => assert.ok(text.includes(formatKeyHint(i))));
  assert.match(formatKeyHint(0), /A \/ D steer, W accelerate/);
  assert.match(formatKeyHint(1), /← \/ → steer, ↑ accelerate/);
});

test('debug link shows only with ?debug', () => {
  assert.equal(isDebugMode(''), false);
  assert.equal(isDebugMode('?x=1'), false);
  assert.equal(isDebugMode('?nodebug'), false);
  assert.equal(isDebugMode('?debug'), true);
  assert.equal(isDebugMode('?a=1&debug'), true);
  const doc = makeDoc();
  applyDebugLink(doc, '?debug');
  assert.equal(doc.els['debug-footer'].hidden, false);
  applyDebugLink(doc, '');
  assert.equal(doc.els['debug-footer'].hidden, true);
});

test('CSS custom properties match theme.palette', () => {
  const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  for (const [name, val] of [['bg', palette.background], ['bg-alt', palette.backgroundAlt], ['panel', palette.panel], ['accent', palette.accent],
    ['danger', palette.danger], ['success', palette.success], ['player-1', palette.player1], ['player-2', palette.player2], ['player-3', palette.player3]]) {
    assert.ok(css.includes(`--${name}: ${val};`), `--${name}`);
  }
});

test('shop overlay uses the shared panel and heading', async () => {
  const { renderShop } = await import('../js/shopView.js');
  const { createShop } = await import('../js/shop.js');
  const { createUpgradeState } = await import('../js/upgrades.js');
  const doc = makeDoc();
  const el = doc.getElementById('screen-shop');
  renderShop(el, createShop(createUpgradeState(2), [0, 1]), doc);
  assert.equal(cls(el, 'panel').length, 1);
  assert.equal(cls(el, 'heading').length, 1);
  assert.equal(cls(el, 'shop-panel').length, 2);
  assert.match(el.text(), /Upgrade shop/);
});
