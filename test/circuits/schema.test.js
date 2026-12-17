import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateCircuit } from '../../src/circuits/schema.js';

const P = (x, y) => ({ x, y });
const square = [P(100, 100), P(200, 100), P(200, 200), P(100, 200)];

function fixture() {
  return {
    id: 'fixture',
    name: 'Fixture',
    width: 1280,
    height: 720,
    surfaces: [{ type: 'asphalt', polygon: square }],
    walls: [{ points: [P(0, 0), P(1280, 0)], closed: false }],
    bridges: [{ points: [P(300, 300), P(400, 300)], width: 40 }],
    startLine: { a: P(500, 100), b: P(500, 200), direction: 0 },
    grid: [0, 1, 2, 3].map((i) => ({ x: 480 - i * 20, y: 150, heading: 0 })),
    checkpoints: [
      { a: P(600, 100), b: P(600, 200) },
      { a: P(700, 100), b: P(700, 200) },
      { a: P(800, 100), b: P(800, 200) },
    ],
    gate: { a: P(900, 100), b: P(900, 200), shortcut: { a: P(950, 100), b: P(950, 200) } },
    racingLine: Array.from({ length: 8 }, (_, i) => ({ x: 100 + i * 50, y: 300, speed: 0.5 })),
    obstacleZones: [{ polygon: square, kinds: ['oil'] }],
    wrenchSpawns: Array.from({ length: 6 }, (_, i) => P(100 + i * 10, 400)),
  };
}

function expectError(mutate, pattern, options) {
  const c = fixture();
  mutate(c);
  const errors = validateCircuit(c, options);
  assert.ok(errors.some((e) => pattern.test(e)), `expected ${pattern}, got ${JSON.stringify(errors)}`);
}

test('valid fixture passes', () => {
  assert.deepEqual(validateCircuit(fixture()), []);
});

test('missing field', () => expectError((c) => delete c.gate, /missing field: gate/));
test('duplicate id', () => expectError(() => {}, /duplicate id: fixture/, { existingIds: ['fixture'] }));
test('wrong width', () => expectError((c) => { c.width = 1000; }, /width must be 1280/));
test('wrong height', () => expectError((c) => { c.height = 600; }, /height must be 720/));
test('point outside field', () => expectError((c) => { c.wrenchSpawns[0] = P(1281, 10); }, /outside the field/));
test('negative point', () => expectError((c) => { c.walls[0].points[0] = P(-1, 0); }, /outside the field/));
test('too few checkpoints', () => expectError((c) => c.checkpoints.pop(), /checkpoints: need at least 3/));
test('grid length not 4', () => expectError((c) => c.grid.pop(), /grid must have exactly 4/));
test('short racing line', () => expectError((c) => c.racingLine.pop(), /racingLine: need at least 8/));
test('racing line speed too high', () => expectError((c) => { c.racingLine[2].speed = 1.1; }, /racingLine\[2\]: speed/));
test('racing line speed negative', () => expectError((c) => { c.racingLine[0].speed = -0.1; }, /racingLine\[0\]: speed/));
test('empty obstacleZones', () => expectError((c) => { c.obstacleZones = []; }, /obstacleZones must not be empty/));
test('too few wrench spawns', () => expectError((c) => c.wrenchSpawns.pop(), /wrenchSpawns: need at least 6/));
test('surface polygon too small', () => expectError((c) => { c.surfaces[0].polygon = square.slice(0, 2); }, /surfaces\[0\]: polygon needs at least 3/));
test('obstacle polygon too small', () => expectError((c) => { c.obstacleZones[0].polygon = square.slice(0, 2); }, /obstacleZones\[0\]: polygon needs at least 3/));
test('wall too short', () => expectError((c) => { c.walls[0].points = [P(0, 0)]; }, /walls\[0\]: needs at least 2/));
test('bridge too short', () => expectError((c) => { c.bridges[0].points = [P(1, 1)]; }, /bridges\[0\]: needs at least 2/));
test('bridge width non-positive', () => expectError((c) => { c.bridges[0].width = 0; }, /bridges\[0\]: width must be positive/));
test('zero-length gate', () => expectError((c) => { c.gate.b = { ...c.gate.a }; }, /gate: zero-length/));
test('zero-length shortcut', () => expectError((c) => { c.gate.shortcut.b = { ...c.gate.shortcut.a }; }, /gate\.shortcut: zero-length/));
test('zero-length checkpoint', () => expectError((c) => { c.checkpoints[1].b = { ...c.checkpoints[1].a }; }, /checkpoints\[1\]: zero-length/));
test('non-object circuit', () => assert.deepEqual(validateCircuit(null), ['circuit: must be an object']));
