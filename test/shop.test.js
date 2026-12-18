import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createShop, handleKey, tick, isDone, SHOP_TIMEOUT } from '../js/shop.js';
import { createUpgradeState, addWrench } from '../js/upgrades.js';

function setup(wrenches = 3) {
  const up = createUpgradeState(3);
  addWrench(up, 0, wrenches);
  addWrench(up, 1, wrenches);
  return { up, shop: createShop(up, [0, 1]) };
}

test('navigation wraps through the 3 options and Done', () => {
  const { shop } = setup();
  const p = shop.panels[0];
  handleKey(shop, 0, 'left');
  assert.equal(p.selected, 3);
  handleKey(shop, 0, 'right');
  assert.equal(p.selected, 0);
  for (let i = 0; i < 4; i++) handleKey(shop, 0, 'right');
  assert.equal(p.selected, 0);
  assert.equal(shop.panels[1].selected, 0);
});

test('a buy action spends wrenches and raises the level', () => {
  const { shop, up } = setup(4);
  handleKey(shop, 0, 'right'); // acceleration
  assert.equal(handleKey(shop, 0, 'accelerate'), true);
  assert.equal(up.players[0].wrenches, 1);
  assert.equal(up.players[0].levels.acceleration, 1);
  assert.equal(up.players[1].wrenches, 4);
});

test('blocked buys change nothing', () => {
  const { shop, up } = setup(2);
  assert.equal(handleKey(shop, 0, 'accelerate'), false);
  assert.equal(up.players[0].wrenches, 2);
  assert.equal(up.players[0].levels.traction, 0);
  up.players[0].wrenches = 3;
  up.players[0].levels.traction = 5;
  handleKey(shop, 0, 'accelerate');
  assert.equal(up.players[0].wrenches, 3);
  assert.equal(up.players[0].levels.traction, 5);
});

test('isDone is true only when all panels are done', () => {
  const { shop } = setup();
  assert.equal(isDone(shop), false);
  handleKey(shop, 0, 'left'); handleKey(shop, 0, 'accelerate');
  assert.equal(isDone(shop), false);
  handleKey(shop, 1, 'left'); handleKey(shop, 1, 'accelerate');
  assert.equal(isDone(shop), true);
});

test('the timeout marks the shop finished', () => {
  const { shop } = setup();
  tick(shop, SHOP_TIMEOUT - 1);
  assert.equal(isDone(shop), false);
  tick(shop, 1);
  assert.equal(isDone(shop), true);
});

test('keys of players without a panel are ignored', () => {
  const { shop } = setup();
  assert.equal(handleKey(shop, 2, 'accelerate'), false);
});
