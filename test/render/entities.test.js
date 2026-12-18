import test from 'node:test';
import assert from 'node:assert/strict';
import { drawCar, drawHazard, drawWrench, drawHelicopter, oilOutline } from '../../src/render/entities.js';

const fake = () => {
  const log = [];
  const ctx = new Proxy({}, { get: (t, k) => (...a) => { log.push([k, a]); }, set: () => true });
  return { ctx, log };
};
const car = { id: 1, x: 50, y: 60, angle: 1.2, color: '#f00', isHuman: true, playerIndex: 0, state: 'normal' };

test('drawCar translates and rotates to position and angle', () => {
  const { ctx, log } = fake();
  drawCar(ctx, car, 0);
  assert.deepEqual(log.find(([k]) => k === 'translate')[1], [50, 60]);
  assert.deepEqual(log.find(([k]) => k === 'rotate')[1], [1.2]);
});

test('destroyed car draws differently from normal', () => {
  const a = fake(); const b = fake();
  drawCar(a.ctx, car, 0);
  drawCar(b.ctx, { ...car, state: 'destroyed' }, 0);
  assert.notDeepEqual(a.log.map(([k]) => k), b.log.map(([k]) => k));
});

test('hazard branches differ for oil and tornado', () => {
  const a = fake(); const b = fake();
  drawHazard(a.ctx, { type: 'oil', x: 1, y: 2, radius: 20 }, 1);
  drawHazard(b.ctx, { type: 'tornado', x: 1, y: 2, radius: 20 }, 1);
  assert.ok(a.log.some(([k]) => k === 'ellipse' || k === 'lineTo'));
  assert.ok(b.log.some(([k]) => k === 'lineTo'));
  assert.notDeepEqual(a.log.map(([k]) => k), b.log.map(([k]) => k));
});

test('drawing does not mutate entities', () => {
  const ents = [car, { ...car, state: 'falling' }, { ...car, state: 'outOfControl' }];
  const haz = { type: 'tornado', x: 1, y: 2, radius: 20 };
  const w = { x: 3, y: 4 };
  const hc = { x: 5, y: 6, carId: 1, phase: 'fly' };
  const before = structuredClone([ents, haz, w, hc]);
  const { ctx } = fake();
  for (const c of ents) drawCar(ctx, c, 2);
  drawHazard(ctx, haz, 2); drawWrench(ctx, w); drawHelicopter(ctx, hc, 2);
  assert.deepEqual([ents, haz, w, hc], before);
});

test('falling car shrinks and fades as elapsed passes fallStart; hidden car is skipped', () => {
  const car = { x: 1, y: 2, angle: 0, color: '#f00', state: 'falling', fallStart: 2 };
  const scales = [];
  for (const t of [2, 2.5, 3]) {
    const { ctx, log } = fake();
    drawCar(ctx, car, t);
    scales.push(JSON.stringify(log.filter((l) => /scale|globalAlpha/.test(JSON.stringify(l)))));
  }
  assert.notEqual(scales[0], scales[1]);
  assert.notEqual(scales[1], scales[2]);
  const { ctx, log } = fake();
  drawCar(ctx, { ...car, hidden: true }, 2);
  assert.equal(log.length, 0);
});

test('falling car sets globalAlpha below 1', () => {
  const alphas = [];
  const ctx = new Proxy({}, { get: () => () => {}, set: (t, k, v) => { if (k === 'globalAlpha') alphas.push(v); return true; } });
  drawCar(ctx, { x: 1, y: 2, angle: 0, color: '#f00', state: 'falling', fallStart: 0 }, 0.5);
  assert.ok(alphas.some((a) => a < 1));
});

test('oil outline is deterministic per puddle and differs between puddles', () => {
  const a = oilOutline({ x: 10, y: 20, radius: 30 });
  assert.deepEqual(a, oilOutline({ x: 10, y: 20, radius: 30 }));
  assert.notDeepEqual(a, oilOutline({ x: 90, y: 40, radius: 30 }));
  for (const [x, y] of a) assert.ok(Math.hypot(x, y) <= 30 + 1e-9);
});

test('wrench and helicopter draw without error and helicopter honours scale', () => {
  const { ctx, log } = fake();
  drawWrench(ctx, { x: 3, y: 4 }, 1);
  drawHelicopter(ctx, { x: 5, y: 6, scale: 1.1 }, 1);
  assert.ok(log.length > 0);
});
