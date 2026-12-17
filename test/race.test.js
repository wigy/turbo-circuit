import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRace, updateRace, getStandings, getCar } from '../src/race/race.js';

const circuit = {
  id: 'sq',
  grid: [0, 1, 2, 3].map((i) => ({ x: 5, y: 5 + i * 3, angle: 0 })),
  checkpoints: [
    { x: 0, y: 0, w: 10, h: 10 },
    { x: 100, y: 0, w: 10, h: 10 },
    { x: 100, y: 100, w: 10, h: 10 },
    { x: 0, y: 100, w: 10, h: 10 },
  ],
};
const at = (i) => ({ x: circuit.checkpoints[i].x + 5, y: circuit.checkpoints[i].y + 5 });
const mk = (slots = [0]) => createRace({ raceNumber: 1, circuit, humans: slots.map((s) => ({ playerId: 'p' + s, slot: s })) });
const lap = (race, id) => { for (const i of [1, 2, 3, 0]) updateRace(race, 1, { [id]: at(i) }); };

test('grid fill for 1, 2 and 3 humans', () => {
  for (const slots of [[0], [0, 2], [2, 0, 1]]) {
    const r = mk(slots);
    assert.equal(r.cars.length, 4);
    r.cars.forEach((c, i) => {
      assert.equal(c.gridIndex, i);
      assert.equal(c.kind, slots.includes(i) ? 'human' : 'computer');
      assert.equal(c.carId, (slots.includes(i) ? 'h' : 'c') + i);
      assert.equal(c.nextCheckpoint, 1);
    });
  }
});

test('invalid arguments throw', () => {
  const h = [{ playerId: 'a', slot: 0 }];
  assert.throws(() => createRace({ raceNumber: 1, circuit, humans: [] }));
  assert.throws(() => createRace({ raceNumber: 1, circuit, humans: [0, 1, 2, 0].map((s) => ({ playerId: 'x', slot: s })) }));
  assert.throws(() => createRace({ raceNumber: 1, circuit, humans: [h[0], h[0]] }));
  assert.throws(() => createRace({ raceNumber: 1, circuit, humans: [{ playerId: 'a', slot: 3 }] }));
  assert.throws(() => createRace({ raceNumber: 0, circuit, humans: h }));
  assert.throws(() => createRace({ raceNumber: 1, circuit: { ...circuit, grid: circuit.grid.slice(0, 3) }, humans: h }));
  assert.throws(() => createRace({ raceNumber: 1, circuit: { ...circuit, checkpoints: [circuit.checkpoints[0]] }, humans: h }));
});

test('full 3-lap run finishes a car', () => {
  const r = mk();
  lap(r, 'h0'); lap(r, 'h0');
  assert.equal(getCar(r, 'h0').lap, 2);
  assert.equal(getCar(r, 'h0').finishTime, null);
  lap(r, 'h0');
  const c = getCar(r, 'h0');
  assert.equal(c.lap, 3);
  assert.equal(c.finishTime, r.time);
  assert.equal(c.finishPlace, 1);
  assert.deepEqual(r.finishOrder, ['h0']);
});

test('out-of-order checkpoints and start-zone loitering give no progress', () => {
  const r = mk();
  updateRace(r, 1, { h0: at(3) });
  updateRace(r, 1, { h0: at(2) });
  updateRace(r, 1, { h0: at(0) });
  updateRace(r, 1, { h0: at(0) });
  let c = getCar(r, 'h0');
  assert.equal(c.nextCheckpoint, 1);
  assert.equal(c.lap, 0);
  updateRace(r, 1, {});
  for (let i = 0; i < 5; i++) updateRace(r, 1, { h0: at(1) });
  assert.equal(c.nextCheckpoint, 2);
  for (const i of [2, 3, 0, 0, 0]) updateRace(r, 1, { h0: at(i) });
  assert.equal(c.lap, 1);
});

test('finish order, tie-break and finishPlace', () => {
  const r = mk([0, 1]);
  for (let l = 0; l < 3; l++) for (const i of [1, 2, 3, 0]) {
    updateRace(r, 1, { c3: at(i), h1: at(i) });
  }
  assert.deepEqual(r.finishOrder, ['h1', 'c3']);
  assert.equal(getCar(r, 'h1').finishPlace, 1);
  assert.equal(getCar(r, 'c3').finishPlace, 2);
  assert.equal(getCar(r, 'h1').finishTime, getCar(r, 'c3').finishTime);
  // later finisher
  for (let l = 0; l < 3; l++) lap(r, 'h0');
  assert.equal(getCar(r, 'h0').finishPlace, 3);
});

test('standings while racing and after finishes', () => {
  const r = mk([0, 1]);
  assert.deepEqual(getStandings(r), ['h0', 'h1', 'c2', 'c3']);
  updateRace(r, 1, { c3: at(1) });
  assert.equal(getStandings(r)[0], 'c3');
  // closer to checkpoint 1 centre ranks ahead on equal progress
  updateRace(r, 1, { h0: { x: 50, y: 5 }, h1: { x: 90, y: 5 } });
  assert.deepEqual(getStandings(r), ['c3', 'h1', 'h0', 'c2']);
  for (let l = 0; l < 3; l++) lap(r, 'h0');
  assert.equal(getStandings(r)[0], 'h0');
  assert.equal(getStandings(r).length, 4);
});

test('standings rank a car awaiting the start zone ahead of less progress', () => {
  const r = mk([0, 1]);
  for (const i of [1, 2, 3]) updateRace(r, 1, { h0: at(i) });
  updateRace(r, 1, { h1: at(1) });
  assert.equal(getCar(r, 'h0').nextCheckpoint, 0);
  assert.deepEqual(getStandings(r), ['h0', 'h1', 'c2', 'c3']);
  updateRace(r, 1, { h1: at(2), h0: { x: 500, y: 500 } });
  assert.equal(getStandings(r)[0], 'h0');
});

test('finished cars stop progressing', () => {
  const r = mk();
  for (let l = 0; l < 3; l++) lap(r, 'h0');
  const t = getCar(r, 'h0').finishTime;
  lap(r, 'h0');
  const c = getCar(r, 'h0');
  assert.equal(c.lap, 3);
  assert.equal(c.finishTime, t);
  assert.deepEqual(r.finishOrder, ['h0']);
});
