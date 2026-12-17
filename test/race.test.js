import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRace, updateRace, getStandings, getCar, getResults, FINAL_RACE, RACE_TIME_LIMIT } from '../src/race/race.js';
import { createUpgradeState } from '../js/upgrades.js';

const circuit = {
  id: 'sq',
  racingLine: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }],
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

// drive cars through 3 laps one after another, in the given order
const finishInOrder = (race, ids) => { for (const id of ids) { lap(race, id); lap(race, id); lap(race, id); } };
const mkN = (slots, raceNumber = 1) => createRace({ raceNumber, circuit, humans: slots.map((s) => ({ playerId: 'p' + s, slot: s })) });

test('race ends only when the last computer car finishes', () => {
  const r = mkN([0, 1]);
  finishInOrder(r, ['h0', 'h1', 'c2']);
  assert.equal(r.finished, false);
  assert.throws(() => getResults(r));
  lap(r, 'c3'); lap(r, 'c3');
  assert.equal(r.finished, false);
  lap(r, 'c3');
  assert.equal(r.finished, true);
  assert.equal(r.endTime, r.time);
});

test('all cars finishing in the same update ends the race', () => {
  const r = mkN([0, 1]);
  for (let l = 0; l < 3; l++) for (const i of [1, 2, 3, 0]) {
    updateRace(r, 1, { h0: at(i), h1: at(i), c2: at(i), c3: at(i) });
  }
  assert.equal(r.finished, true);
  const res = getResults(r);
  assert.deepEqual(res.advancing, ['p0', 'p1']);
});

test('mixed order H1, C1, H2, C2 with two humans', () => {
  const r = mkN([0, 2]);
  finishInOrder(r, ['h0', 'c1', 'h2', 'c3']);
  const res = getResults(r);
  assert.deepEqual(res.finishOrder, ['h0', 'c1', 'h2', 'c3']);
  assert.deepEqual(res.advancing, ['p0', 'p2']);
  assert.deepEqual(res.eliminated, []);
  const r2 = mkN([0, 2]);
  finishInOrder(r2, ['h0', 'c1', 'c3', 'h2']);
  assert.equal(r2.finished, true);
  const res2 = getResults(r2);
  assert.deepEqual(res2.advancing, ['p0']);
  assert.deepEqual(res2.eliminated, ['p2']);
  assert.deepEqual(res2.players[1], { playerId: 'p2', slot: 2, carId: 'h2', place: null, advanced: false });
});

test('results for 1 and 3 humans', () => {
  const r = mkN([1]);
  finishInOrder(r, ['c0', 'c2', 'c3', 'h1']);
  assert.deepEqual(getResults(r).eliminated, ['p1']);
  const r3 = mkN([0, 1, 2]);
  finishInOrder(r3, ['h1', 'c3', 'h0', 'h2']);
  const res = getResults(r3);
  assert.equal(res.raceNumber, 1);
  assert.equal(res.circuitId, 'sq');
  assert.deepEqual(res.advancing, ['p1']);
  assert.deepEqual(res.eliminated, ['p0', 'p2']);
});

test('a human who never finishes is eliminated', () => {
  const r = mkN([0, 1]);
  finishInOrder(r, ['h0', 'c2', 'c3']);
  assert.equal(r.finished, true);
  const res = getResults(r);
  assert.deepEqual(res.advancing, ['p0']);
  assert.deepEqual(res.eliminated, ['p1']);
  assert.equal(res.players[1].place, null);
});

test('gameWon only on race 85 with an advancing human', () => {
  const win = mkN([0], FINAL_RACE);
  finishInOrder(win, ['h0', 'c1', 'c2', 'c3']);
  assert.equal(getResults(win).gameWon, true);
  const lose = mkN([0], FINAL_RACE);
  finishInOrder(lose, ['c1', 'c2', 'c3', 'h0']);
  const res = getResults(lose);
  assert.equal(res.gameWon, false);
  assert.deepEqual(res.eliminated, ['p0']);
  const other = mkN([0], 84);
  finishInOrder(other, ['h0', 'c1', 'c2', 'c3']);
  assert.equal(getResults(other).gameWon, false);
});

test('updateRace after finish changes nothing', () => {
  const r = mkN([0]);
  finishInOrder(r, ['h0', 'c1', 'c2', 'c3']);
  const before = JSON.stringify(getResults(r));
  const time = r.time;
  lap(r, 'h0');
  updateRace(r, 5, {});
  assert.equal(r.time, time);
  assert.equal(JSON.stringify(getResults(r)), before);
});

test('time limit ends the race: finished humans advance, unfinished are eliminated', () => {
  const r = mkN([0, 1]);
  finishInOrder(r, ['h0']);
  assert.equal(r.finished, false);
  updateRace(r, RACE_TIME_LIMIT, {});
  assert.equal(r.finished, true);
  assert.equal(r.endTime, r.time);
  const res = getResults(r);
  assert.deepEqual(res.advancing, ['p0']);
  assert.deepEqual(res.eliminated, ['p1']);
});

test('race places 4 wrenches and collects them for human cars only', async () => {
  const c = { ...circuit, racingLine: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }] };
  const r = createRace({ raceNumber: 1, circuit: c, humans: [{ playerId: 0, slot: 0 }] });
  assert.equal(r.wrenches.length, 4);
  const s = createUpgradeState(3);
  updateRace(r, 0.1, { c1: { x: 100, y: 0 } }, s);
  assert.equal(r.wrenches.filter((w) => w.taken).length, 0);
  updateRace(r, 0.1, { h0: { x: 100, y: 0, destroyed: true } }, s);
  assert.equal(s.players[0].wrenches, 0);
  updateRace(r, 0.1, { h0: { x: 100, y: 0 } }, s);
  assert.equal(s.players[0].wrenches, 1);
});

test('createRace throws without a racingLine', () => {
  const { racingLine, ...noLine } = circuit;
  assert.throws(() => createRace({ raceNumber: 1, circuit: noLine, humans: [{ playerId: 'p0', slot: 0 }] }));
});

test('wrench count is credited by player id, not grid slot', () => {
  const upgrades = createUpgradeState(3);
  const r1 = createRace({ raceNumber: 1, circuit, humans: [{ playerId: 1, slot: 2 }] });
  updateRace(r1, 0.1, { h2: { x: 100, y: 0 } }, upgrades);
  assert.equal(upgrades.players[1].wrenches, 1);
  assert.equal(upgrades.players[2].wrenches, 0);
  // same player in a different slot next race keeps their count
  const r2 = createRace({ raceNumber: 2, circuit, humans: [{ playerId: 1, slot: 0 }] });
  assert.equal(r2.wrenches.length, 4);
  updateRace(r2, 0.1, { h0: { x: 0, y: 100 } }, upgrades);
  assert.equal(upgrades.players[1].wrenches, 2);
});

test('wrenches use the circuit wrenchSpawns when available', () => {
  const spawns = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ x: 200 + i, y: 300 }));
  const r = createRace({ raceNumber: 1, circuit: { ...circuit, wrenchSpawns: spawns }, humans: [{ playerId: 0, slot: 0 }] });
  assert.deepEqual(r.wrenches.map((w) => w.x), [200, 202, 204, 206]);
});
