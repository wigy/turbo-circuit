import test from 'node:test';
import assert from 'node:assert/strict';
import { ordinal } from '../../src/render/ordinal.js';

test('ordinal formats suffixes', () => {
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21].map(ordinal), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st']);
});
