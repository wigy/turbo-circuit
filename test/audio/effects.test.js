import test from 'node:test';
import assert from 'node:assert/strict';
import { effects } from '../../src/audio/effects.js';
import { createFakeContext } from './fake-context.js';

const names = ['crash', 'gateOpen', 'gateClose', 'pickup', 'helicopter', 'slip', 'raceStart', 'raceFinish', 'upgrade'];

test('all spec effects are registered', () => {
  assert.deepEqual(Object.keys(effects).sort(), [...names].sort());
});

for (const name of names) {
  test(`effect ${name} runs, starts/stops sources, lasts < 3 s`, () => {
    const ctx = createFakeContext();
    const dest = ctx.createGain();
    assert.doesNotThrow(() => effects[name](ctx, dest, {}));
    const sources = ctx.nodes.filter((n) => n.kind === 'osc' || n.kind === 'buffer');
    assert.ok(sources.length > 0);
    for (const s of sources) {
      assert.equal(s.started, 1);
      assert.equal(s.stopped, 1);
      assert.ok(s.stopAt - ctx.currentTime < 3, `${name} too long`);
    }
  });
}
