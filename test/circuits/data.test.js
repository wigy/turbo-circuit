import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CIRCUITS, SUPER_SPEEDWAY } from '../../src/circuits/index.js';
import { validateCircuit } from '../../src/circuits/schema.js';
import {
  bridgeStatus,
  createLapTracker,
  distancePointSegment,
  segmentIntersection,
  surfaceAt,
} from '../../src/circuits/geometry.js';

const MARGIN = 40;
const ALL = [...CIRCUITS, SUPER_SPEEDWAY];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const onAsphalt = (c, p) => surfaceAt(c, p) === 'asphalt' || bridgeStatus(c, p).onBridge;
const loopSegments = (pts) => pts.map((a, i) => ({ a, b: pts[(i + 1) % pts.length] }));
const mean = (poly) => ({
  x: poly.reduce((s, p) => s + p.x, 0) / poly.length,
  y: poly.reduce((s, p) => s + p.y, 0) / poly.length,
});

/** Every point of a circuit that is not the full-field grass background. */
function trackPoints(c) {
  return [
    ...c.surfaces.filter((s) => s.type !== 'grass').flatMap((s) => s.polygon),
    ...c.walls.flatMap((w) => w.points),
    ...c.bridges.flatMap((b) => b.points),
    c.startLine.a, c.startLine.b, c.gate.a, c.gate.b, c.gate.shortcut.a, c.gate.shortcut.b,
    ...c.grid,
    ...c.checkpoints.flatMap((k) => [k.a, k.b]),
    ...c.racingLine,
    ...c.obstacleZones.flatMap((z) => z.polygon),
    ...c.wrenchSpawns,
  ];
}

/** Index range (inclusive, wrapping) of racing line points skipped by the shortcut. */
function skippedRange(c) {
  const nearest = (p) => c.racingLine.reduce((best, q, i) => (dist(p, q) < dist(p, c.racingLine[best]) ? i : best), 0);
  return { from: nearest(c.gate.shortcut.a), to: nearest(c.gate.shortcut.b) };
}
const inRange = (i, { from, to }, n) => ((i - from + n) % n) <= ((to - from + n) % n);
const loopLength = (pts) => loopSegments(pts).reduce((s, { a, b }) => s + dist(a, b), 0);
function arcLength(pts, from, to) {
  let len = 0;
  for (let i = from; i !== to; i = (i + 1) % pts.length) len += dist(pts[i], pts[(i + 1) % pts.length]);
  return len;
}

test('circuit ids are unique and the registry is in race order', () => {
  assert.equal(CIRCUITS.length, 8);
  assert.ok(SUPER_SPEEDWAY);
  const ids = ALL.map((c) => c.id);
  assert.equal(ids.length, 9);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(ids, [
    'oval-warm-up', 'figure-eight', 'hairpin-hills', 'bridge-run',
    'chicane-alley', 'sand-trap', 'overpass', 'spiral-finale', 'super-speedway',
  ]);
});

test('the Super Speedway is the fastest, widest and busiest circuit', () => {
  const asphaltWidth = (c) => {
    const [a, b] = c.startLine ? [c.startLine.a, c.startLine.b] : [];
    return dist(a, b);
  };
  for (const c of CIRCUITS) {
    assert.ok(asphaltWidth(SUPER_SPEEDWAY) > asphaltWidth(c), `wider than ${c.id}`);
    assert.ok(SUPER_SPEEDWAY.obstacleZones.length > c.obstacleZones.length, `more zones than ${c.id}`);
  }
  assert.equal(Math.max(...SUPER_SPEEDWAY.racingLine.map((p) => p.speed)), 1);
  assert.equal(SUPER_SPEEDWAY.bridges.length, 0);
});

test('Sand Trap has sand and is wider than the early circuits', () => {
  const sandTrap = CIRCUITS[5];
  assert.ok(sandTrap.surfaces.filter((s) => s.type === 'sand').length >= 4);
  assert.ok(dist(sandTrap.startLine.a, sandTrap.startLine.b) > dist(CIRCUITS[0].startLine.a, CIRCUITS[0].startLine.b));
});

for (const [index, c] of ALL.entries()) {
  test(`${c.name}: passes schema validation`, () => {
    const others = ALL.filter((_, i) => i !== index).map((o) => o.id);
    assert.deepEqual(validateCircuit(c, { existingIds: others }), []);
  });

  test(`${c.name}: everything lies in the field with a margin`, () => {
    for (const p of trackPoints(c)) {
      assert.ok(p.x >= MARGIN && p.x <= c.width - MARGIN && p.y >= MARGIN && p.y <= c.height - MARGIN,
        `(${p.x}, ${p.y}) is closer than ${MARGIN} to the field edge`);
    }
  });

  test(`${c.name}: grid slots, racing line, wrenches and zones are on asphalt`, () => {
    c.grid.forEach((g, i) => assert.equal(surfaceAt(c, g), 'asphalt', `grid[${i}]`));
    c.racingLine.forEach((p, i) => assert.ok(onAsphalt(c, p), `racingLine[${i}]`));
    c.wrenchSpawns.forEach((p, i) => assert.ok(onAsphalt(c, p), `wrenchSpawns[${i}]`));
    c.obstacleZones.forEach((z, i) => {
      assert.equal(surfaceAt(c, mean(z.polygon)), 'asphalt', `obstacleZones[${i}] centre`);
      z.polygon.forEach((p) => assert.equal(surfaceAt(c, p), 'asphalt', `obstacleZones[${i}] corner`));
    });
  });

  test(`${c.name}: item counts and speeds`, () => {
    assert.ok(c.checkpoints.length >= 4);
    assert.ok(c.racingLine.length >= 24);
    assert.ok(c.wrenchSpawns.length >= 6 && c.wrenchSpawns.length <= 10);
    const speeds = c.racingLine.map((p) => p.speed);
    assert.ok(Math.min(...speeds) < 0.8, 'corners are slower');
    assert.ok(Math.max(...speeds) >= 0.95, 'straights are fast');
    assert.ok(c.surfaces.some((s) => s.type === 'grass'));
    assert.ok(c.walls.length > 0);
  });

  test(`${c.name}: wrenches are a small offset from the racing line, off the bridges`, () => {
    for (const p of c.wrenchSpawns) {
      const d = Math.min(...loopSegments(c.racingLine).map((s) => distancePointSegment(p, s.a, s.b)));
      assert.ok(d > 2 && d <= 20, `wrench is ${d.toFixed(1)} from the racing line`);
      const status = bridgeStatus(c, p);
      assert.ok(!status.onBridge && !status.fallen);
    }
  });

  test(`${c.name}: obstacle zones avoid bridges and the start grid`, () => {
    for (const z of c.obstacleZones) {
      for (const p of z.polygon) {
        assert.ok(!bridgeStatus(c, p).onBridge, 'zone on a bridge');
        for (const g of c.grid) assert.ok(dist(p, g) > 60, 'zone on the start grid');
      }
    }
  });

  test(`${c.name}: start line is crossed once by the racing line, grid sits behind it in two rows`, () => {
    const crossings = loopSegments(c.racingLine).filter((s) => segmentIntersection(s.a, s.b, c.startLine.a, c.startLine.b));
    assert.equal(crossings.length, 1);
    const dir = { x: Math.cos(c.startLine.direction), y: Math.sin(c.startLine.direction) };
    const mid = { x: (c.startLine.a.x + c.startLine.b.x) / 2, y: (c.startLine.a.y + c.startLine.b.y) / 2 };
    const behind = c.grid.map((g) => -((g.x - mid.x) * dir.x + (g.y - mid.y) * dir.y));
    behind.forEach((b) => assert.ok(b > 0, 'slot is behind the line'));
    assert.ok(Math.abs(behind[0] - behind[1]) < 0.5 && Math.abs(behind[2] - behind[3]) < 0.5, 'rows are aligned');
    assert.ok(behind[2] - behind[0] > 20, 'two distinct rows');
    c.grid.forEach((g) => assert.ok(Math.abs(g.heading - c.startLine.direction) < 1e-9));
  });

  test(`${c.name}: each checkpoint is crossed once by the racing line`, () => {
    for (const k of c.checkpoints) {
      const n = loopSegments(c.racingLine).filter((s) => segmentIntersection(s.a, s.b, k.a, k.b)).length;
      assert.equal(n, 1);
    }
  });

  test(`${c.name}: racing line yields exactly one lap through the checkpoints in order`, () => {
    const tracker = createLapTracker(c);
    const path = [c.grid[0], ...c.racingLine, c.racingLine[0]];
    const events = [];
    for (let i = 0; i + 1 < path.length; i++) events.push(...tracker.update(path[i], path[i + 1], false));
    assert.deepEqual(events.filter((e) => 'checkpoint' in e).map((e) => e.checkpoint), c.checkpoints.map((_, i) => i));
    assert.equal(events.filter((e) => e.lap).length, 1);
    assert.equal(events.at(-1).lap, true);
    assert.equal(tracker.lapsCompleted, 1);
  });

  test(`${c.name}: gate blocks a shortcut that skips only part of the loop and is shorter`, () => {
    const { shortcut, a, b } = c.gate;
    assert.ok(segmentIntersection(a, b, shortcut.a, shortcut.b), 'gate crosses the shortcut');
    assert.ok(!loopSegments(c.racingLine).some((s) => segmentIntersection(s.a, s.b, a, b)), 'racing line avoids the gate');
    const range = skippedRange(c);
    const skipped = arcLength(c.racingLine, range.from, range.to);
    assert.ok(dist(shortcut.a, shortcut.b) < skipped, 'shortcut is shorter than the normal route');
    assert.ok(skipped < loopLength(c.racingLine) * 0.75, 'only part of the loop is skipped');
    const kept = c.checkpoints.filter((k) => {
      const mid = { x: (k.a.x + k.b.x) / 2, y: (k.a.y + k.b.y) / 2 };
      const i = c.racingLine.reduce((best, q, j) => (dist(mid, q) < dist(mid, c.racingLine[best]) ? j : best), 0);
      return !inRange(i, range, c.racingLine.length);
    });
    assert.ok(kept.length >= 1, 'at least one checkpoint is not skipped by the shortcut');
  });
}

test('bridges sit on the self-crossings of the racing line', () => {
  const expected = {
    'oval-warm-up': 0, 'figure-eight': 1, 'hairpin-hills': 0, 'bridge-run': 2,
    'chicane-alley': 0, 'sand-trap': 0, overpass: 3, 'spiral-finale': 1, 'super-speedway': 0,
  };
  for (const c of ALL) {
    const segs = loopSegments(c.racingLine);
    let crossings = 0;
    for (let i = 0; i < segs.length; i++) {
      for (let j = i + 2; j < segs.length; j++) {
        if (i === 0 && j === segs.length - 1) continue;
        const hit = segmentIntersection(segs[i].a, segs[i].b, segs[j].a, segs[j].b);
        if (hit) {
          crossings++;
          assert.ok(bridgeStatus(c, hit).onBridge, `${c.id}: crossing is not on a bridge`);
        }
      }
    }
    assert.equal(c.bridges.length, expected[c.id]);
    assert.equal(crossings, expected[c.id]);
  }
});

test('walls are open along bridges', () => {
  for (const c of ALL) {
    for (const b of c.bridges) {
      for (const w of c.walls) {
        for (let i = 0; i + 1 < w.points.length; i++) {
          const mid = { x: (w.points[i].x + w.points[i + 1].x) / 2, y: (w.points[i].y + w.points[i + 1].y) / 2 };
          const centre = b.points[Math.floor(b.points.length / 2)];
          assert.ok(dist(mid, centre) > 20, `${c.id}: wall at the middle of a bridge`);
        }
      }
    }
  }
});
