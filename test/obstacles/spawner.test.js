import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnObstacles, obstacleCounts, mulberry32 } from '../../src/obstacles/index.js';

const zones = [
  { type: 'oil', x: 0, y: 0, w: 400, h: 300 },
  { type: 'tornado', x: 500, y: 0, w: 400, h: 300 },
  { type: 'any', x: 0, y: 400, w: 400, h: 300 },
];
const inZone = (o, z) => o.x >= z.x && o.x <= z.x + z.w && o.y >= z.y && o.y <= z.y + z.h;

test('count matches the curve', () => {
  for (const race of [1, 2, 4, 7, 20, 85]) {
    const list = spawnObstacles(race, zones, mulberry32(race));
    const c = obstacleCounts(race);
    assert.equal(list.filter((o) => o.type === 'oil').length, c.oil);
    assert.equal(list.filter((o) => o.type === 'tornado').length, c.tornado);
  }
});

test('points lie in matching zones and do not overlap', () => {
  const list = spawnObstacles(85, zones, mulberry32(7));
  for (const o of list) {
    assert.ok(zones.some((z) => (z.type === o.type || z.type === 'any') && inZone(o, z)));
  }
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const d = Math.hypot(list[i].x - list[j].x, list[i].y - list[j].y);
      assert.ok(d >= list[i].radius + list[j].radius);
    }
  }
});

test('deterministic with a seed', () => {
  assert.deepEqual(spawnObstacles(30, zones, mulberry32(42)), spawnObstacles(30, zones, mulberry32(42)));
});

test('empty zones give an empty list', () => {
  assert.deepEqual(spawnObstacles(85, [], mulberry32(1)), []);
});

test('a tiny zone terminates and holds fewer obstacles', () => {
  const tiny = [{ type: 'any', x: 0, y: 0, w: 5, h: 5 }];
  const list = spawnObstacles(85, tiny, mulberry32(1));
  assert.ok(list.length < 12);
  assert.ok(list.length >= 1);
});
