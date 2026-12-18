import test from 'node:test';
import assert from 'node:assert/strict';
import { buildHudModel } from '../../src/render/hudModel.js';

const mk = (humans, extra = {}) => {
  const cars = [];
  for (let i = 0; i < 4; i++) {
    const h = i < humans;
    cars.push({ id: i, x: 0, y: 0, angle: 0, color: '#abc', isHuman: h, playerIndex: h ? i : undefined, state: 'normal', lap: 2, position: i + 1, wrenches: i, ...(extra[i] || {}) });
  }
  return { cars, race: { number: 7, totalLaps: 3, elapsed: 0 } };
};

test('one panel per human', () => {
  for (const n of [1, 2, 3]) assert.equal(buildHudModel(mk(n)).panels.length, n);
});

test('panel text has lap, ordinal position, wrenches; race number shown', () => {
  const m = buildHudModel(mk(2));
  assert.equal(m.title.text, 'RACE 7');
  assert.match(m.panels[1].text, /^P2 LAP 2\/3 {2}POS 2nd {2}.* 1$/u);
  assert.equal(m.standings.length, 4);
});

test('laps are clamped to 1..3', () => {
  assert.match(buildHudModel(mk(1, { 0: { lap: 9 } })).panels[0].text, /LAP 3\/3/);
  assert.match(buildHudModel(mk(1, { 0: { lap: 0 } })).panels[0].text, /LAP 1\/3/);
});

test('upgrade highlight at 3+ wrenches', () => {
  assert.equal(buildHudModel(mk(1, { 0: { wrenches: 2 } })).panels[0].highlight, false);
  assert.equal(buildHudModel(mk(1, { 0: { wrenches: 3 } })).panels[0].highlight, true);
});

test('finished car shows FINISHED; frame is not mutated', () => {
  const f = mk(1, { 0: { state: 'finished' } });
  const copy = structuredClone(f);
  assert.match(buildHudModel(f).panels[0].text, /FINISHED/);
  assert.deepEqual(f, copy);
});
