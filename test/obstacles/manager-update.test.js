import test from 'node:test';
import assert from 'node:assert/strict';
import { ObstacleManager, mulberry32, createObstacle } from '../../src/obstacles/index.js';

const zones = [{ polygon: [{ x: 0, y: 0 }, { x: 800, y: 0 }, { x: 800, y: 600 }, { x: 0, y: 600 }], kinds: ['oil', 'tornado'] }];

function setup(obstacles) {
  const m = new ObstacleManager({ zones, rng: mulberry32(1) });
  m.startRace(1);
  m.obstacles.push(...obstacles);
  const calls = [];
  const physics = { loseControl: (id, o) => calls.push([id, o]) };
  return { m, calls, physics };
}
const car = (id, x, y) => ({ id, x, y, radius: 8 });
const oil = (id, x = 100, y = 100) => createObstacle(id, 'oil', x, y);
const tornado = (id, x = 100, y = 100) => createObstacle(id, 'tornado', x, y);

test('oil triggers once with 1.2 s, cooldown suppresses repeats, then expires', () => {
  const { m, calls, physics } = setup([oil(1)]);
  const c = [car('a', 100, 100)];
  m.update(1 / 60, c, physics);
  assert.deepEqual(calls, [['a', { duration: 1.2, source: 'oil' }]]);
  for (let t = 0; t < 1.6; t += 1 / 60) m.update(1 / 60, c, physics); // within 1.2 + 0.5
  assert.equal(calls.length, 1);
  for (let t = 0; t < 0.3; t += 1 / 60) m.update(1 / 60, c, physics);
  assert.equal(calls.length, 2);
});

test('tornado uses 1.8 s', () => {
  const { m, calls, physics } = setup([tornado(1)]);
  m.update(0.01, [car('a', 100, 100)], physics);
  assert.deepEqual(calls[0], ['a', { duration: 1.8, source: 'tornado' }]);
});

test('no contact, no call; an empty (active-only) car list triggers nothing', () => {
  const { m, calls, physics } = setup([oil(1)]);
  m.update(0.1, [car('a', 500, 500)], physics);
  m.update(0.1, [], physics);
  assert.equal(calls.length, 0);
});

test('longer duration wins when two obstacles overlap', () => {
  const a = setup([oil(1), tornado(2)]);
  a.m.update(0.01, [car('a', 100, 100)], a.physics);
  assert.deepEqual(a.calls.map((c) => c[1].duration), [1.2, 1.8]);
  const b = setup([tornado(1), oil(2)]);
  b.m.update(0.01, [car('a', 100, 100)], b.physics);
  assert.deepEqual(b.calls.map((c) => c[1].duration), [1.8]);
});

test('one call per car in contact; clear resets', () => {
  const { m, calls, physics } = setup([oil(1)]);
  m.update(0.01, [car('a', 100, 100), car('b', 105, 100)], physics);
  assert.equal(calls.length, 2);
  m.clear();
  assert.deepEqual(m.obstacles, []);
});

test('tornadoes move during update and stay in zones', () => {
  const m = new ObstacleManager({ zones, rng: mulberry32(9) });
  m.startRace(4);
  const t = m.obstacles.find((o) => o.type === 'tornado');
  const { x, y } = t;
  for (let i = 0; i < 600; i++) m.update(1 / 60, [], { loseControl() {} });
  assert.ok(t.x !== x || t.y !== y);
  assert.ok(t.x >= 0 && t.x <= 800 && t.y >= 0 && t.y <= 600);
});

test('update returns the events reported by physics for new losses', () => {
  const { m } = setup([oil(1)]);
  const physics = { loseControl: (id, o) => ({ type: 'controlLost', carId: id, kind: o.source }) };
  const events = m.update(1 / 60, [car('a', 100, 100)], physics);
  assert.deepEqual(events, [{ type: 'controlLost', carId: 'a', kind: 'oil' }]);
  assert.deepEqual(m.update(1 / 60, [car('a', 100, 100)], physics), []);
});

test('tornadoes move and stay in zones on real circuits at race 85', async () => {
  const { CIRCUITS, SUPER_SPEEDWAY } = await import('../../src/circuits/index.js');
  const { pointInPolygon } = await import('../../src/obstacles/spawner.js');
  for (const circuit of [...CIRCUITS, SUPER_SPEEDWAY]) {
    const m = new ObstacleManager({ zones: circuit.obstacleZones, rng: mulberry32(5) });
    m.startRace(85);
    const ts = m.obstacles.filter((o) => o.type === 'tornado');
    assert.ok(ts.length > 0);
    const start = ts.map((t) => [t.x, t.y]);
    for (let i = 0; i < 600; i++) {
      m.update(1 / 60, [], { loseControl() {} });
      for (const t of ts) {
        assert.ok(circuit.obstacleZones.some((z) => pointInPolygon(t.x, t.y, z.polygon)), `${circuit.id} tornado left zones`);
      }
    }
    ts.forEach((t, i) => assert.ok(t.x !== start[i][0] || t.y !== start[i][1], `${circuit.id} tornado frozen`));
  }
});
