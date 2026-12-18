import test from 'node:test';
import assert from 'node:assert/strict';
import { createOverlays } from '../../src/render/overlays.js';
import { buildResultModel, buildUpgradeModel, buildGameOverModel } from '../../src/render/overlayModels.js';

class FakeEl {
  constructor(doc, tag) { this.ownerDocument = doc; this.tag = tag; this.children = []; this.attrs = {}; this.listeners = {}; this.style = {}; this.textContent = ''; this.hidden = false; this.classList = { add: (c) => { this.className += ' ' + c; } }; this.className = ''; }
  get firstChild() { return this.children[0] || null; }
  appendChild(c) { this.children.push(c); return c; }
  removeChild(c) { this.children.splice(this.children.indexOf(c), 1); return c; }
  setAttribute(k, v) { this.attrs[k] = v; }
  addEventListener(t, f) { (this.listeners[t] ||= []).push(f); }
  click() { if (!this.disabled) (this.listeners.click || []).forEach((f) => f()); }
  all(pred, out = []) { if (pred(this)) out.push(this); this.children.forEach((c) => c.all(pred, out)); return out; }
}
const doc = { createElement: (t) => new FakeEl(doc, t) };
const setup = (handlers) => { const rootEl = new FakeEl(doc, 'body'); const o = createOverlays(rootEl, handlers); return { rootEl, o, overlay: rootEl.children[0] }; };

const standings = [
  { id: 'p1', name: '<script>alert(1)</script>', isHuman: true, finished: true, time: 30 },
  { id: 'c1', name: 'CPU', isHuman: false, finished: true, time: 31 },
];

test('showResult renders one row per car; names are text', () => {
  const { o, overlay } = setup();
  o.showResult(buildResultModel({ raceNumber: 1, standings, humans: [{ id: 'p1', advances: true }] }));
  assert.equal(overlay.hidden, false);
  assert.equal(overlay.all((e) => e.tag === 'li').length, 2);
  assert.equal(overlay.all((e) => e.textContent === '<script>alert(1)</script>').length, 1);
  assert.equal(overlay.all((e) => e.tag === 'script').length, 0);
  assert.equal(overlay.all((e) => e.attrs.role === 'dialog').length, 1);
});

test('hide hides the root', () => {
  const { o, overlay } = setup();
  o.showGameOver(buildGameOverModel({ raceNumber: 2 }));
  o.hide();
  assert.equal(overlay.hidden, true);
});

test('Continue calls onContinue once', () => {
  let n = 0;
  const { o, overlay } = setup({ onContinue: () => n++ });
  o.showResult(buildResultModel({ raceNumber: 1, standings, humans: [] }));
  overlay.all((e) => e.textContent === 'Continue')[0].click();
  assert.equal(n, 1);
});

test('upgrade buttons: disabled when unaffordable, enabled call onUpgrade', () => {
  const calls = [];
  const { o, overlay } = setup({ onUpgrade: (p, k) => calls.push([p, k]) });
  o.showUpgrade(buildUpgradeModel({ players: [{ index: 0, wrenches: 3 }, { index: 1, wrenches: 1 }] }));
  const btns = overlay.all((e) => e.tag === 'button');
  assert.equal(btns.length, 8);
  assert.equal(btns.filter((b) => b.disabled).length, 3);
  btns[0].click(); btns[4].click(); btns[7].click();
  assert.deepEqual(calls, [[0, 'traction'], [1, 'skip']]);
});

test('restart calls onRestart', () => {
  let n = 0;
  const { o, overlay } = setup({ onRestart: () => n++ });
  o.showGameOver(buildGameOverModel({ raceNumber: 4 }));
  overlay.all((e) => e.tag === 'button')[0].click();
  assert.equal(n, 1);
});
