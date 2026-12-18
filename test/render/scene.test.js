import test from 'node:test';
import assert from 'node:assert/strict';
import { theme } from '../../src/render/theme.js';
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
test('walls: shadow, concrete body, highlight and dashed paint strokes per wall', () => {
  const c = fakeCtx();
  const w = { points: [{ x: 0, y: 0 }, { x: 5, y: 5 }] };
  drawWalls(c, [w, w, w]);
  assert.equal(c.calls.filter((x) => x === 'stroke').length, 12); // shadow, body, highlight, dashes x 3 walls
  assert.equal(c.calls.filter((x) => x === 'setLineDash').length, 3);
  const widths = c.props.filter(([k]) => k === 'lineWidth').map(([, v]) => v);
  assert.ok(widths.includes(theme.wallBaseWidth));
  assert.equal(c.calls.filter((x) => x === 'translate').length, 6); // shadow and highlight offsets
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
  assert.equal(c.calls.filter((x) => x === 'fill').length, 3); // base, dark squares, grain
  // Dark squares: after the base quad, one quad per cell with (row + col) even; 2 rows x cols cells, half dark.
  const moves = c.full.filter(([k]) => k === 'moveTo').slice(1, -1).map(([, a]) => a);
  const rows = theme.startCheckRows;
  const cols = Math.round(60 / (theme.startLineWidth * 2 / rows));
  assert.equal(moves.length, Math.ceil(rows * cols / 2));
  // Starting corners alternate: the first cell of row 1 is offset by one column from row 0.
  const dark = [];
  for (let r = 0; r < rows; r++) for (let col = 0; col < cols; col++) if ((r + col) % 2 === 0) dark.push([r, col]);
  const cw = 60 / cols; const size = theme.startLineWidth * 2 / rows;
  moves.forEach(([x, y], i) => {
    const [r, col] = dark[i];
    assert.ok(Math.abs(y - col * cw) < 1e-6);
    assert.ok(Math.abs(Math.abs(x) - Math.abs(-rows * size / 2 + r * size)) < 1e-6);
  });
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
  // Fill paths: 2 x 3 lineTo. Edge strokes: 6 outer edges x 5 passes (shadow, shade, red, white, highlight); with the seam it would be 8 x 5.
  assert.equal(c.calls.filter((x) => x === 'lineTo').length, 2 * 3 + 2 * 3 + 6 * 5); // + clip path
});

test('track: kerb skips corridor edges that lie inside the road', () => {
  const road = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 20 }, { x: 0, y: 20 }];
  // Corridor overlapping the road, sharing no edges: its short ends are interior, only the long sides poke out.
  const corridor = [{ x: 40, y: 10 }, { x: 60, y: 10 }, { x: 60, y: 60 }, { x: 40, y: 60 }];
  const c = fakeCtx();
  drawTrack(c, [{ type: 'asphalt', polygon: road }, { type: 'asphalt', polygon: corridor }]);
  // Kerb strokes are moveTo followed by lineTo; none may run along y=10 between the corridor's x=40..60.
  const segs = [];
  c.full.forEach(([k, a], i) => { if (k === 'moveTo' && c.full[i + 1][0] === 'lineTo' && c.full[i + 2][0] !== 'lineTo') segs.push([a, c.full[i + 1][1]]); });
  assert.ok(segs.length > 0);
  assert.ok(!segs.some(([a, b]) => a[1] === 10 && b[1] === 10 && Math.min(a[0], b[0]) >= 40 && Math.max(a[0], b[0]) <= 60));
  // The road's bottom edge is open only across the corridor mouth, so it is still kerbed on both sides of it.
  assert.ok(segs.some(([a, b]) => a[1] === 20 && b[1] === 20 && Math.min(a[0], b[0]) < 40));
  assert.ok(!segs.some(([a, b]) => a[1] === 20 && b[1] === 20 && Math.min(a[0], b[0]) > 41 && Math.max(a[0], b[0]) < 59));
});

test('track: outer edges are cached per surfaces array', () => {
  const surfaces = [{ type: 'asphalt', polygon: sq }];
  const a = fakeCtx(); const b = fakeCtx();
  drawTrack(a, surfaces);
  surfaces[0].polygon = [{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 50, y: 50 }]; // would change edges if recomputed
  drawTrack(b, surfaces);
  const lines = (c) => c.full.filter(([k]) => k === 'lineTo').map(([, a]) => a.join(','));
  assert.deepEqual(lines(a).slice(0, 3), lines(b).slice(0, 3));
});

test('track: kerb is clipped inside the asphalt and wider than the wall base so it shows beside walls', async () => {
  const { CIRCUITS } = await import('../../src/circuits/index.js');
  const c1 = CIRCUITS[0];
  const c = fakeCtx();
  drawTrack(c, c1.surfaces);
  assert.ok(c.calls.includes('clip'));
  const widths = c.props.filter(([k]) => k === 'lineWidth').map(([, v]) => v);
  const kerbW = 2 * (theme.kerbWidth + theme.wallBaseWidth / 2);
  assert.ok(widths.includes(kerbW));
  // Visible kerb band (inner half) exceeds the part hidden under the wall base.
  assert.ok(kerbW / 2 - theme.wallBaseWidth / 2 > 0);
});
