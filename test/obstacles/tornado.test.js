import test from 'node:test';
import assert from 'node:assert/strict';
import { updateTornado, createObstacle, mulberry32 } from '../../src/obstacles/index.js';
import { pointInPolygon } from '../../src/obstacles/spawner.js';

const poly = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }];
const zones = [{ polygon: poly, kinds: ['tornado'] }];

test('tornado stays in the zone over many steps', () => {
  const t = createObstacle(1, 'tornado', 50, 50);
  const rng = mulberry32(5);
  let moved = false;
  for (let i = 0; i < 20000; i++) {
    updateTornado(t, 1 / 60, zones, rng);
    assert.ok(pointInPolygon(t.x, t.y, poly));
    if (t.x !== 50 || t.y !== 50) moved = true;
  }
  assert.ok(moved);
});

test('speed is 40 px/s', () => {
  const t = createObstacle(1, 'tornado', 50, 50);
  updateTornado(t, 0.1, zones, mulberry32(1));
  assert.ok(Math.abs(Math.hypot(t.vx, t.vy) - 40) < 1e-9);
});

test('velocity reflects at the boundary', () => {
  const t = createObstacle(1, 'tornado', 99, 50);
  t.vx = 40; t.vy = 0; t.headingTimer = 100;
  updateTornado(t, 0.1, zones, mulberry32(1));
  assert.equal(t.x, 99);
  assert.equal(t.vx, -40);
});

test('heading changes after the interval', () => {
  const t = createObstacle(1, 'tornado', 50, 50);
  const rng = mulberry32(2);
  updateTornado(t, 0.01, zones, rng);
  const { vx, vy } = t;
  for (let i = 0; i < 200; i++) updateTornado(t, 0.01, zones, rng); // 2 s
  const changed = t.vx !== vx || t.vy !== vy;
  for (let i = 0; i < 100; i++) updateTornado(t, 0.01, zones, rng); // > 3 s total
  assert.ok(changed || t.vx !== vx || t.vy !== vy);
});

test('zones of kind any are allowed; oil does not move', () => {
  const any = [{ polygon: poly, kinds: ['any'] }];
  const t = createObstacle(1, 'tornado', 50, 50);
  updateTornado(t, 0.5, any, mulberry32(3));
  assert.ok(t.x !== 50 || t.y !== 50);
  const oil = createObstacle(2, 'oil', 50, 50);
  updateTornado(oil, 1, zones, mulberry32(3));
  assert.deepEqual([oil.x, oil.y], [50, 50]);
});

test('the tornado body (radius) stays inside the zone', () => {
  const t = createObstacle(1, 'tornado', 50, 50);
  const rng = mulberry32(11);
  for (let i = 0; i < 5000; i++) {
    updateTornado(t, 1 / 60, zones, rng);
    assert.ok(t.x - t.radius >= 0 && t.x + t.radius <= 100 && t.y - t.radius >= 0 && t.y + t.radius <= 100);
  }
});
