import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CIRCUITS, SUPER_SPEEDWAY } from '../../src/circuits/index.js';
import { ALL_CIRCUITS, LAYERS, circuitLabel, drawCircuit } from '../../src/circuits/viewer.js';

/** Canvas context stand-in that records the calls and ignores property writes. */
function mockContext() {
  const calls = [];
  return new Proxy({ calls }, {
    get: (target, name) => (name in target ? target[name] : (...args) => calls.push([name, ...args])),
    set: () => true,
  });
}

test('every circuit draws with all layers on', () => {
  for (const c of ALL_CIRCUITS) {
    const ctx = mockContext();
    drawCircuit(ctx, c, Object.fromEntries(LAYERS.map(([key]) => [key, true])));
    assert.ok(ctx.calls.length > 100, `${c.id} draws something`);
  }
});

test('with every layer off only the background is drawn', () => {
  const ctx = mockContext();
  drawCircuit(ctx, CIRCUITS[0], {});
  assert.deepEqual(ctx.calls.map((c) => c[0]), ['clearRect', 'fillRect']);
});

test('the viewer lists all nine circuits and labels the bonus', () => {
  assert.equal(ALL_CIRCUITS.length, 9);
  assert.equal(ALL_CIRCUITS[8], SUPER_SPEEDWAY);
  assert.equal(circuitLabel(CIRCUITS[0], 0), '1. Oval Warm-up');
  assert.equal(circuitLabel(SUPER_SPEEDWAY, 8), 'Bonus: Super Speedway');
});
