import test from 'node:test';
import assert from 'node:assert/strict';
import { createRenderer } from '../../src/render/renderer.js';

test('draw clears then calls scene functions in order', () => {
  const log = [];
  const ctx = new Proxy({}, {
    get: (t, k) => (...a) => { log.push(k); },
    set: () => true,
  });
  const canvas = { width: 0, height: 0, getContext: () => ctx };
  const rec = (n) => () => log.push(n);
  const scene = {
    drawTrack: rec('track'), drawWalls: rec('walls'), drawBridges: rec('bridges'),
    drawStartLine: rec('start'), drawGate: rec('gate'),
  };
  const r = createRenderer(canvas, { scene, window: { innerWidth: 800, innerHeight: 600, devicePixelRatio: 2 } });
  assert.equal(canvas.width, 1600);
  log.length = 0;
  r.draw({ circuit: {}, gate: { open: false } });
  assert.ok(log.indexOf('clearRect') >= 0);
  const order = log.filter((x) => ['fillRect', 'track', 'walls', 'bridges', 'start', 'gate'].includes(x));
  assert.deepEqual(order, ['fillRect', 'track', 'walls', 'bridges', 'start', 'gate']);
  assert.ok(log.indexOf('clearRect') < log.indexOf('track'));
});

test('frame.time reaches drawGate (default 0)', () => {
  const ctx = new Proxy({}, { get: () => () => {}, set: () => true });
  const canvas = { width: 0, height: 0, getContext: () => ctx };
  const seen = [];
  const noop = () => {};
  const scene = { drawTrack: noop, drawWalls: noop, drawBridges: noop, drawStartLine: noop, drawGate: (c, g, o, t) => seen.push([o, t]) };
  const r = createRenderer(canvas, { scene, window: { innerWidth: 800, innerHeight: 600, devicePixelRatio: 1 } });
  r.draw({ circuit: {}, gate: { open: true }, time: 2.5 });
  r.draw({ circuit: {}, gate: { open: false } });
  assert.deepEqual(seen, [[true, 2.5], [false, 0]]);
});

test('draws a Circuits-schema circuit with finite coordinates on the 1280x720 field', async () => {
  const { validateCircuit } = await import('../../src/circuits/schema.js');
  const P = (x, y) => ({ x, y });
  const sq = [P(100, 100), P(200, 100), P(200, 200), P(100, 200)];
  const circuit = {
    id: 'f', name: 'F', width: 1280, height: 720,
    surfaces: [{ type: 'asphalt', polygon: sq }],
    walls: [{ points: [P(0, 0), P(1280, 0)], closed: false }],
    bridges: [{ points: [P(300, 300), P(400, 300)], width: 40 }],
    startLine: { a: P(500, 100), b: P(500, 200), direction: 0 },
    grid: [0, 1, 2, 3].map((i) => ({ x: 480 - i * 20, y: 150, heading: 0 })),
    checkpoints: [600, 700, 800].map((x) => ({ a: P(x, 100), b: P(x, 200) })),
    gate: { a: P(900, 100), b: P(900, 200), shortcut: { a: P(950, 100), b: P(950, 200) } },
    racingLine: Array.from({ length: 8 }, (_, i) => ({ x: 100 + i * 50, y: 300, speed: 0.5 })),
    obstacleZones: [{ polygon: sq, kinds: ['oil'] }],
    wrenchSpawns: Array.from({ length: 6 }, (_, i) => P(100 + i * 10, 400)),
  };
  assert.deepEqual(validateCircuit(circuit), []);
  const log = [];
  const ctx = new Proxy({}, {
    get: (t, k) => (...a) => { log.push([k, a]); },
    set: () => true,
  });
  const canvas = { width: 0, height: 0, getContext: () => ctx };
  const r = createRenderer(canvas, { window: { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1 } });
  for (const open of [false, true]) {
    log.length = 0;
    r.draw({ circuit, gate: { open } });
    const names = log.map(([k]) => k);
    assert.ok(names.includes('fill'));
    assert.ok(names.includes('arc'));
    for (const [, args] of log) for (const v of args) {
      if (typeof v === 'number') assert.ok(Number.isFinite(v));
    }
    const sc = log.find(([k]) => k === 'scale');
    assert.deepEqual(sc[1], [1, 1]);
    assert.ok(log.some(([k, a]) => k === 'moveTo' && Math.abs(a[0] - 500) <= 6 && Math.abs(a[1] - 100) <= 6)); // start line strip
    assert.ok(log.some(([k, a]) => k === 'moveTo' && a[0] === 900 && a[1] === 100) || open); // gate
  }
});

test('every registered circuit renders open and closed with finite arguments', async () => {
  const { CIRCUITS, SUPER_SPEEDWAY } = await import('../../src/circuits/index.js');
  const all = [...CIRCUITS, ...(SUPER_SPEEDWAY ? [SUPER_SPEEDWAY] : [])];
  assert.ok(all.length >= CIRCUITS.length && CIRCUITS.length >= 4);
  for (const circuit of all) {
    const log = [];
    const ctx = new Proxy({}, {
      get: (t, k) => (...a) => { log.push([k, a]); },
      set: () => true,
    });
    const canvas = { width: 0, height: 0, getContext: () => ctx };
    const r = createRenderer(canvas, { window: { innerWidth: 1000, innerHeight: 700, devicePixelRatio: 1 } });
    for (const open of [false, true]) {
      log.length = 0;
      r.draw({ circuit, gate: { open } });
      assert.ok(log.length > 0, circuit.id);
      for (const [, args] of log) for (const v of args) {
        if (typeof v === 'number') assert.ok(Number.isFinite(v), circuit.id);
      }
    }
  }
});

test('draw calls the entity callback after the static scene, inside the transform', () => {
  const log = [];
  const ctx = new Proxy({}, { get: (t, k) => (...a) => { log.push(k); }, set: () => true });
  const canvas = { width: 0, height: 0, getContext: () => ctx };
  const scene = {
    drawTrack() {}, drawWalls() {}, drawBridges() {}, drawStartLine() {}, drawGate: () => log.push('gate'),
  };
  const r = createRenderer(canvas, { scene, window: { innerWidth: 800, innerHeight: 600, devicePixelRatio: 1 } });
  log.length = 0;
  r.draw({ circuit: {}, gate: { open: false } }, () => log.push('entities'));
  assert.ok(log.indexOf('scale') < log.indexOf('gate'));
  assert.ok(log.indexOf('gate') < log.indexOf('entities'));
  assert.ok(log.indexOf('entities') < log.indexOf('restore'));
});

test('full frame draws entities in documented order and empty arrays do not throw', () => {
  const log = [];
  const ctx = new Proxy({}, { get: (t, k) => (...a) => {}, set: () => true });
  const canvas = { width: 0, height: 0, getContext: () => ctx };
  const scene = { drawTrack() {}, drawWalls() {}, drawBridges() {}, drawStartLine() {}, drawGate: () => log.push('gate') };
  const rec = (n) => () => log.push(n);
  const entities = { drawOil: rec('oil'), drawWrench: rec('wrench'), drawTornado: rec('tornado'), drawCar: rec('car'), drawHelicopter: rec('heli') };
  const r = createRenderer(canvas, { scene, entities, hud: rec('hud'), window: { innerWidth: 800, innerHeight: 600, devicePixelRatio: 1 } });
  const frame = {
    circuit: {}, gate: { open: false },
    cars: [{ id: 1 }], hazards: [{ type: 'tornado' }, { type: 'oil' }], wrenches: [{ x: 1, y: 1 }],
    helicopters: [{ x: 0, y: 0 }], race: { number: 1, totalLaps: 3, elapsed: 1 },
  };
  const copy = structuredClone(frame);
  r.draw(frame);
  assert.deepEqual(log, ['gate', 'oil', 'wrench', 'tornado', 'car', 'heli', 'hud']);
  assert.deepEqual(frame, copy);
  const empty = { circuit: {}, cars: [], hazards: [], wrenches: [], helicopters: [], race: { number: 1, totalLaps: 3, elapsed: 0 } };
  assert.doesNotThrow(() => r.draw(empty));
});
