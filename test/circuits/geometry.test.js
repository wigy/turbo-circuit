import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeFixture } from './fixture.js';
import * as api from '../../src/circuits/index.js';
import {
  surfaceAt, distanceToWall, segmentHitsWall, bridgeStatus, createLapTracker,
  gateBlocksSegment, racingLineProgress, randomPointInZone, randomWrenchSpawn,
} from '../../src/circuits/geometry.js';

const P = (x, y) => ({ x, y });
const c = makeFixture();

test('index re-exports the public functions', () => {
  for (const name of ['surfaceAt', 'distanceToWall', 'segmentHitsWall', 'bridgeStatus', 'createLapTracker',
    'gateBlocksSegment', 'racingLineProgress', 'randomPointInZone', 'randomWrenchSpawn']) {
    assert.equal(typeof api[name], 'function', name);
  }
});

test('surfaceAt: asphalt, overlapping sand, grass', () => {
  assert.equal(surfaceAt(c, P(120, 120)), 'asphalt');
  assert.equal(surfaceAt(c, P(250, 200)), 'sand');
  assert.equal(surfaceAt(c, P(900, 600)), 'grass');
});

test('distanceToWall', () => {
  assert.equal(distanceToWall(c, P(300, 80)), 30);
  assert.equal(distanceToWall(c, P(650, 150)), 50); // closing segment of the closed wall
});

test('segmentHitsWall: hit, miss, parallel', () => {
  const hit = segmentHitsWall(c, P(300, 80), P(300, 20));
  assert.deepEqual(hit.point, { x: 300, y: 50 });
  assert.deepEqual(hit.segment, { a: P(50, 50), b: P(550, 50) });
  assert.equal(segmentHitsWall(c, P(300, 80), P(300, 60)), null);
  assert.equal(segmentHitsWall(c, P(60, 40), P(500, 40)), null); // parallel
});

test('bridgeStatus', () => {
  assert.deepEqual(bridgeStatus(c, P(200, 400)), { onBridge: true, fallen: false });
  assert.deepEqual(bridgeStatus(c, P(200, 420)), { onBridge: true, fallen: false }); // edge
  assert.deepEqual(bridgeStatus(c, P(200, 430)), { onBridge: false, fallen: true });
  assert.deepEqual(bridgeStatus(c, P(200, 200)), { onBridge: false, fallen: false }); // far beside, on asphalt
  assert.deepEqual(bridgeStatus(c, P(350, 400)), { onBridge: false, fallen: false });
  assert.deepEqual(bridgeStatus(c, P(900, 100)), { onBridge: false, fallen: false });
});

const path = (xs, y = 200) => xs.slice(1).map((x, i) => [P(xs[i], y), P(x, y)]);
const run = (tracker, moves) => moves.flatMap(([a, b]) => tracker.update(a, b, false));

test('lap tracker: full lap gives one lap event', () => {
  const t = createLapTracker(c);
  const events = run(t, path([100, 200, 300, 400, 500]));
  assert.deepEqual(events, [{ checkpoint: 0 }, { checkpoint: 1 }, { checkpoint: 2 }]);
  // return to the start line moving forward (+x) from the left of it
  events.push(...run(t, [[P(100, 200), P(200, 200)]]));
  assert.equal(events.filter((e) => e.lap).length, 1);
  assert.equal(t.lapsCompleted, 1);
  assert.equal(t.nextCheckpoint, 0);
});

test('lap tracker: skipped checkpoint gives no lap', () => {
  const t = createLapTracker(c);
  run(t, [[P(200, 200), P(300, 200)], [P(400, 200), P(500, 200)]]); // cp0, skip cp1, cp2 ignored
  assert.equal(t.nextCheckpoint, 1);
  assert.deepEqual(run(t, [[P(100, 200), P(200, 200)]]), []);
  assert.equal(t.lapsCompleted, 0);
});

test('lap tracker: reverse start line crossing is ignored', () => {
  const t = createLapTracker(c);
  run(t, path([200, 300, 400, 500]));
  assert.equal(t.nextCheckpoint, 3);
  assert.deepEqual(run(t, [[P(200, 200), P(100, 200)]]), []);
  assert.equal(t.lapsCompleted, 0);
  assert.equal(t.nextCheckpoint, 3);
});

test('lap tracker: two laps count 2', () => {
  const t = createLapTracker(c);
  for (let lap = 0; lap < 2; lap++) {
    run(t, path([200, 300, 400, 500]));
    run(t, [[P(100, 200), P(200, 200)]]);
  }
  assert.equal(t.lapsCompleted, 2);
});

test('gateBlocksSegment', () => {
  assert.equal(gateBlocksSegment(c, P(750, 150), P(850, 150), false), true);
  assert.equal(gateBlocksSegment(c, P(750, 150), P(850, 150), true), false);
  assert.equal(gateBlocksSegment(c, P(750, 300), P(850, 300), false), false);
});

test('racingLineProgress finds the nearest point', () => {
  assert.deepEqual(racingLineProgress(c, P(205, 210)), { index: 2, distance: Math.hypot(5, 10) });
});

function seeded(seed) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

test('random helpers stay inside the zone / spawn list', () => {
  const rng = seeded(7);
  for (let i = 0; i < 50; i++) {
    const p = randomPointInZone(c, rng);
    assert.ok(p.x >= 100 && p.x <= 200 && p.y >= 500 && p.y <= 600);
    assert.ok(c.wrenchSpawns.includes(randomWrenchSpawn(c, rng)));
  }
  assert.equal(typeof randomPointInZone(c).x, 'number');
});
