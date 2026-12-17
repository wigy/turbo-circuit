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
  const order = log.filter((x) => ['track', 'walls', 'bridges', 'start', 'gate'].includes(x));
  assert.deepEqual(order, ['track', 'walls', 'bridges', 'start', 'gate']);
  assert.ok(log.indexOf('clearRect') < log.indexOf('track'));
});
