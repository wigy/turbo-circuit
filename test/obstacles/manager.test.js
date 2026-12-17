import test from 'node:test';
import assert from 'node:assert/strict';
import { ObstacleManager, mulberry32 } from '../../src/obstacles/index.js';

const zones = [{ type: 'any', x: 0, y: 0, w: 800, h: 600 }];

test('startRace replaces the list', () => {
  const m = new ObstacleManager({ zones, rng: mulberry32(3) });
  m.startRace(2);
  assert.equal(m.obstacles.length, 1);
  const firstIds = m.obstacles.map((o) => o.id);
  m.startRace(4);
  assert.equal(m.obstacles.length, 3);
  assert.ok(m.obstacles.every((o) => !firstIds.includes(o.id)));
  m.startRace(1);
  assert.equal(m.obstacles.length, 0);
});

test('clear empties the list', () => {
  const m = new ObstacleManager({ zones, rng: mulberry32(3) });
  m.startRace(10);
  m.clear();
  assert.deepEqual(m.obstacles, []);
});
