import test from 'node:test';
import assert from 'node:assert/strict';
import { placeWrenches, collectWrenches, PICKUP_RADIUS } from '../js/wrenches.js';
import { createUpgradeState } from '../js/upgrades.js';

const square = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }];
const human = (playerIndex, x, y, extra = {}) => ({ kind: 'human', playerIndex, x, y, ...extra });

test('placeWrenches returns count, evenly spaced, on the path', () => {
  const w = placeWrenches(square, 4);
  assert.equal(w.length, 4);
  assert.deepEqual(w.map((p) => [p.x, p.y]), [[0, 0], [100, 0], [100, 100], [0, 100]]);
  assert.ok(w.every((p) => p.taken === false));
  const w8 = placeWrenches(square, 8);
  assert.deepEqual(w8[1], { x: 50, y: 0, taken: false });
});

test('collectWrenches respects the radius', () => {
  const s = createUpgradeState(1);
  const w = [{ x: 50, y: 50, taken: false }];
  assert.equal(collectWrenches(w, [human(0, 50 + PICKUP_RADIUS + 1, 50)], PICKUP_RADIUS, s).length, 0);
  assert.equal(collectWrenches(w, [human(0, 50 + PICKUP_RADIUS, 50)], PICKUP_RADIUS, s).length, 1);
  assert.equal(s.players[0].wrenches, 1);
  assert.equal(w[0].taken, true);
});

test('a wrench is collected only once', () => {
  const s = createUpgradeState(1);
  const w = [{ x: 0, y: 0, taken: false }];
  collectWrenches(w, [human(0, 0, 0)], PICKUP_RADIUS, s);
  assert.equal(collectWrenches(w, [human(0, 0, 0)], PICKUP_RADIUS, s).length, 0);
  assert.equal(s.players[0].wrenches, 1);
});

test('computer and destroyed cars are ignored', () => {
  const s = createUpgradeState(2);
  const w = [{ x: 0, y: 0, taken: false }];
  const cars = [{ kind: 'computer', playerIndex: 1, x: 0, y: 0 }, human(0, 0, 0, { state: 'destroyed' })];
  assert.equal(collectWrenches(w, cars, PICKUP_RADIUS, s).length, 0);
  assert.equal(w[0].taken, false);
});

test('the right player is credited when two cars are near', () => {
  const s = createUpgradeState(3);
  const w = [{ x: 0, y: 0, taken: false }];
  const res = collectWrenches(w, [human(0, 100, 100), human(2, 3, 4)], PICKUP_RADIUS, s);
  assert.equal(res[0].playerIndex, 2);
  assert.deepEqual(s.players.map((p) => p.wrenches), [0, 0, 1]);
});

test('HUD text shows the player count', async () => {
  const { wrenchHudText } = await import('../js/wrenches.js');
  const s = createUpgradeState(3);
  s.players[1].wrenches = 2;
  assert.equal(wrenchHudText(s, 1), 'Wrenches: 2');
  assert.equal(wrenchHudText(s, 0), 'Wrenches: 0');
});

test('drawWrenches draws only untaken wrenches', async () => {
  const { drawWrenches } = await import('../js/wrenches.js');
  let translates = 0;
  const ctx = new Proxy({}, { get: (_, k) => (k === 'translate' ? () => { translates++; } : () => {}), set: () => true });
  drawWrenches(ctx, [{ x: 1, y: 1, taken: false }, { x: 2, y: 2, taken: true }]);
  assert.equal(translates, 1);
});
