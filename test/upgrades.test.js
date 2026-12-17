import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WRENCH_COST, MAX_LEVEL, createUpgradeState, addWrench, canBuy, buy,
  applyUpgrades, resetUpgrades,
} from '../js/upgrades.js';

test('initial state per player count', () => {
  for (const n of [1, 2, 3]) {
    const s = createUpgradeState(n);
    assert.equal(s.players.length, n);
    for (const p of s.players) {
      assert.deepEqual(p, { wrenches: 0, levels: { traction: 0, acceleration: 0, topSpeed: 0 } });
    }
  }
});

test('addWrench accumulates per player only', () => {
  const s = createUpgradeState(3);
  addWrench(s, 1);
  addWrench(s, 1, 2);
  assert.equal(s.players[1].wrenches, 3);
  assert.equal(s.players[0].wrenches, 0);
  assert.equal(s.players[2].wrenches, 0);
});

test('buy succeeds with enough wrenches', () => {
  const s = createUpgradeState(2);
  addWrench(s, 0, 3);
  assert.equal(canBuy(s, 0, 'traction'), true);
  assert.equal(buy(s, 0, 'traction'), true);
  assert.equal(s.players[0].wrenches, 0);
  assert.equal(s.players[0].levels.traction, 1);
  assert.equal(s.players[1].levels.traction, 0);
});

test('buy with insufficient wrenches does nothing', () => {
  const s = createUpgradeState(1);
  addWrench(s, 0, 2);
  assert.equal(canBuy(s, 0, 'topSpeed'), false);
  assert.equal(buy(s, 0, 'topSpeed'), false);
  assert.equal(s.players[0].wrenches, 2);
  assert.equal(s.players[0].levels.topSpeed, 0);
});

test('buy at max level does nothing and keeps wrenches', () => {
  const s = createUpgradeState(1);
  addWrench(s, 0, WRENCH_COST * (MAX_LEVEL + 1));
  for (let i = 0; i < MAX_LEVEL; i++) assert.equal(buy(s, 0, 'acceleration'), true);
  const left = s.players[0].wrenches;
  assert.equal(buy(s, 0, 'acceleration'), false);
  assert.equal(s.players[0].wrenches, left);
  assert.equal(s.players[0].levels.acceleration, MAX_LEVEL);
});

test('unknown kind throws', () => {
  const s = createUpgradeState(1);
  assert.throws(() => canBuy(s, 0, 'nitro'));
  assert.throws(() => buy(s, 0, 'nitro'));
});

test('applyUpgrades scales each kind', () => {
  const base = { traction: 100, acceleration: 50, topSpeed: 240, color: 'red' };
  const levels = { traction: 1, acceleration: 3, topSpeed: 2 };
  const out = applyUpgrades(base, levels);
  assert.ok(Math.abs(out.traction - 110) < 1e-9);
  assert.ok(Math.abs(out.acceleration - 65) < 1e-9);
  assert.ok(Math.abs(out.topSpeed - 288) < 1e-9);
  assert.equal(out.color, 'red');
});

test('applyUpgrades level 0 is identity and does not mutate', () => {
  const base = { traction: 100, acceleration: 50, topSpeed: 240 };
  const copy = { ...base };
  const levels = { traction: 0, acceleration: 0, topSpeed: 0 };
  const out = applyUpgrades(base, levels);
  assert.deepEqual(out, base);
  assert.notEqual(out, base);
  assert.deepEqual(base, copy);
  assert.deepEqual(levels, { traction: 0, acceleration: 0, topSpeed: 0 });
});

test('resetUpgrades clears all values', () => {
  const s = createUpgradeState(2);
  addWrench(s, 0, 5);
  addWrench(s, 1, 3);
  buy(s, 1, 'traction');
  resetUpgrades(s);
  assert.deepEqual(s, createUpgradeState(2));
});
