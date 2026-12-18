import test from 'node:test';
import assert from 'node:assert/strict';
import { buildUpgradeModel, buildResultModel, buildGameOverModel } from '../../src/render/overlayModels.js';

test('upgrade options enabled at exactly 3 wrenches, disabled at 2', () => {
  const m = buildUpgradeModel({ players: [{ index: 0, wrenches: 3 }, { index: 1, wrenches: 2 }] });
  assert.deepEqual(m.players[0].options.map((o) => o.key), ['traction', 'acceleration', 'topSpeed']);
  assert.ok(m.players[0].options.every((o) => o.enabled));
  assert.ok(m.players[1].options.every((o) => !o.enabled));
  assert.equal(m.players[1].skip.enabled, true);
});

test('upgrade cost is always 3', () => {
  const m = buildUpgradeModel({ players: [{ index: 0, wrenches: 0 }, { index: 2, wrenches: 9 }] });
  assert.equal(m.cost, 3);
  assert.ok(m.players.every((p) => p.options.every((o) => o.cost === 3)));
});

const standings = [
  { id: 'c1', name: 'CPU 1', isHuman: false, finished: true, time: 40 },
  { id: 'p1', name: 'P1', isHuman: true, finished: true, time: 41 },
  { id: 'c2', name: 'CPU 2', isHuman: false, finished: true, time: 42 },
  { id: 'p2', name: 'P2', isHuman: true, finished: false, time: null },
];

test('result model marks advancing and eliminated humans', () => {
  const m = buildResultModel({ raceNumber: 3, standings, humans: [{ id: 'p1', advances: true }, { id: 'p2', advances: false }] });
  assert.equal(m.header, 'Race 3 complete');
  assert.equal(m.rows.find((r) => r.id === 'p1').status, 'ADVANCES');
  assert.equal(m.rows.find((r) => r.id === 'p2').status, 'ELIMINATED');
  assert.equal(m.rows.find((r) => r.id === 'c1').status, undefined);
  assert.equal(m.gameOver, false);
});

test('gameOver only when no human advances', () => {
  const m = buildResultModel({ raceNumber: 3, standings, humans: [{ id: 'p1', advances: false }, { id: 'p2', advances: false }] });
  assert.equal(m.gameOver, true);
});

test('computer cars keep their finishing order', () => {
  const m = buildResultModel({ raceNumber: 1, standings, humans: [] });
  assert.deepEqual(m.rows.map((r) => r.id), ['c1', 'p1', 'c2', 'p2']);
  assert.deepEqual(m.rows.map((r) => r.position), [1, 2, 3, 4]);
});

test('game over model carries race number and completion text', () => {
  const m = buildGameOverModel({ raceNumber: 12, players: [] });
  assert.equal(m.title, 'GAME OVER');
  assert.equal(m.raceNumber, 12);
  assert.equal(m.completedText, '');
  assert.equal(buildGameOverModel({ raceNumber: 85, completed: true }).completedText, 'Super Speedway complete');
});
