import test from 'node:test';
import assert from 'node:assert/strict';
import { drawGate, drawWalls, drawBridges, drawTrack, drawStartLine } from '../../src/render/scene.js';

function fakeCtx() {
  const calls = [];
  const full = [];
  const props = [];
  return new Proxy({ calls }, {
    get: (t, k) => (k === 'calls' ? calls : k === 'full' ? full : k === 'props' ? props : (...a) => { calls.push(k); full.push([k, a]); }),
    set: (t, k, v) => { props.push([k, v]); full.push(['=' + String(k), [v]]); return true; },
  });
}
const sq = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }];
const gate = { a: { x: 0, y: 0 }, b: { x: 0, y: 100 }, shortcut: { a: { x: 0, y: 0 }, b: { x: 0, y: 100 } } };

test('gate draws differently open and closed', () => {
  const a = fakeCtx(); const b = fakeCtx();
  drawGate(a, gate, true);
  drawGate(b, gate, false);
  assert.notDeepEqual(a.calls, b.calls);
  assert.ok(a.calls.includes('arc'));
  assert.ok(a.calls.includes('setLineDash') && b.calls.includes('setLineDash'));
  assert.ok(a.props.some(([k]) => k === 'shadowBlur'));
  assert.ok(!b.props.some(([k]) => k === 'shadowBlur'));
  assert.ok(b.calls.includes('lineTo'));
});
test('walls: three strokes per wall (dark base, white, dashed red)', () => {
  const c = fakeCtx();
  const w = { points: [{ x: 0, y: 0 }, { x: 5, y: 5 }] };
  drawWalls(c, [w, w, w]);
  assert.equal(c.calls.filter((x) => x === 'stroke').length, 9);
  assert.equal(c.calls.filter((x) => x === 'setLineDash').length, 3);
});
test('bridges: shadow and deck per bridge', () => {
  const c = fakeCtx();
  const br = (y) => ({ points: [{ x: 0, y }, { x: 50, y }], width: 10 });
  drawBridges(c, [br(1), br(5)]);
  assert.equal(c.calls.filter((x) => x === 'fill').length, 4);
});

test('track: dashed kerb for asphalt only', () => {
  const a = fakeCtx(); const b = fakeCtx();
  drawTrack(a, [{ type: 'asphalt', polygon: sq }]);
  drawTrack(b, [{ type: 'sand', polygon: sq }, { type: 'grass', polygon: sq }]);
  assert.ok(a.calls.includes('setLineDash'));
  assert.ok(!b.calls.includes('setLineDash'));
  assert.ok(a.calls.filter((x) => x === 'stroke').length >= 3);
  assert.equal(b.calls.filter((x) => x === 'stroke').length, 1);
});
test('bridges draw plank lines', () => {
  const c = fakeCtx();
  drawBridges(c, [{ points: [{ x: 0, y: 0 }, { x: 120, y: 0 }], width: 10 }]);
  assert.ok(c.calls.filter((x) => x === 'moveTo').length > 8);
});
test('start line fills alternating squares', () => {
  const c = fakeCtx();
  drawStartLine(c, { a: { x: 0, y: 0 }, b: { x: 0, y: 60 } });
  assert.equal(c.calls.filter((x) => x === 'fill').length, 2);
  assert.ok(c.calls.filter((x) => x === 'moveTo').length >= 1 + 6);
  assert.doesNotThrow(() => drawStartLine(c, null));
});
test('gate pulse depends on time; dash and shadow are restored', () => {
  const radius = (t) => {
    const c = fakeCtx();
    drawGate(c, gate, true, t);
    return c.full.find(([k]) => k === 'arc')[1][2];
  };
  assert.notEqual(radius(0), radius(0.25));
  const c = fakeCtx();
  drawGate(c, gate, true, 1);
  const n = (k) => c.calls.filter((x) => x === k).length;
  assert.equal(n('save'), n('restore'));
  assert.ok(c.props.some(([k, v]) => k === 'shadowBlur' && v > 0));
  assert.equal(c.props.filter(([k]) => k === 'shadowBlur').pop()[1], 0);
});

test('track: grass surfaces are not filled over the background', () => {
  const c = fakeCtx();
  drawTrack(c, [{ type: 'grass', polygon: sq }]);
  assert.ok(!c.calls.includes('fill'));
});
test('bridges: plank spacing is even across short segments', () => {
  const c = fakeCtx();
  const pts = Array.from({ length: 41 }, (_, i) => ({ x: i * 3, y: 0 }));
  drawBridges(c, [{ points: pts, width: 10 }]);
  const xs = c.full.filter(([k, a], i) => k === 'moveTo' && c.full[i + 1][0] === 'lineTo' && c.full[i + 1][1][0] === a[0]).map(([, a]) => a[0]);
  const gaps = xs.slice(1).map((x, i) => x - xs[i]);
  assert.ok(gaps.length > 3);
  for (const g of gaps) assert.ok(Math.abs(g - gaps[0]) < 1e-6);
});

test('track: kerb and shadow skip the edge shared by adjacent asphalt quads', () => {
  const c = fakeCtx();
  const q1 = [{ x: 0, y: 0 }, { x: 8, y: 0 }, { x: 8, y: 10 }, { x: 0, y: 10 }];
  const q2 = [{ x: 8, y: 0 }, { x: 16, y: 0 }, { x: 16, y: 10 }, { x: 8, y: 10 }];
  drawTrack(c, [{ type: 'asphalt', polygon: q1 }, { type: 'asphalt', polygon: q2 }]);
  // Fill paths: 2 x 3 lineTo. Edge strokes: 6 outer edges x 3 passes (shadow, red, white); with the seam it would be 8 x 3.
  assert.equal(c.calls.filter((x) => x === 'lineTo').length, 2 * 3 + 6 * 3);
});
