import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnObstacles, obstacleCounts, mulberry32 } from '../../src/obstacles/index.js';

const rect = (x, y, w, h, kinds) => ({
  polygon: [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }],
  kinds,
});
// Circuit-schema zones: an L-shaped oil zone, a tornado zone and a shared zone.
const zones = [
  {
    polygon: [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 100 }, { x: 100, y: 100 }, { x: 100, y: 300 }, { x: 0, y: 300 }],
    kinds: ['oil'],
  },
  rect(500, 0, 400, 300, ['tornado']),
  rect(0, 400, 400, 300, ['oil', 'tornado']),
];
function inPolygon(o, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > o.y !== b.y > o.y && o.x < ((b.x - a.x) * (o.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
const inZone = (o, z) => inPolygon(o, z.polygon);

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
    assert.ok(zones.some((z) => z.kinds.includes(o.type) && inZone(o, z)));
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
  const tiny = [rect(0, 0, 5, 5, ['oil', 'tornado'])];
  const list = spawnObstacles(85, tiny, mulberry32(1));
  assert.ok(list.length < 12);
  assert.ok(list.length >= 1);
});

test('zones without a matching kind spawn nothing of that kind', () => {
  const list = spawnObstacles(85, [rect(0, 0, 400, 300, ['oil'])], mulberry32(1));
  assert.ok(list.length > 0);
  assert.ok(list.every((o) => o.type === 'oil'));
});
