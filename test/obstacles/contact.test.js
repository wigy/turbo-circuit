import test from 'node:test';
import assert from 'node:assert/strict';
import { findContacts } from '../../src/obstacles/index.js';

const ob = (id, x, y, radius = 10) => ({ id, type: 'oil', x, y, radius });
const car = (id, x, y) => ({ id, x, y, radius: 8 });

test('overlap, touching edge and no overlap', () => {
  assert.equal(findContacts([ob(1, 0, 0)], [car('a', 10, 0)]).length, 1);
  assert.equal(findContacts([ob(1, 0, 0)], [car('a', 18, 0)]).length, 1);
  assert.equal(findContacts([ob(1, 0, 0)], [car('a', 18.1, 0)]).length, 0);
});

test('several cars and obstacles', () => {
  const r = findContacts([ob(1, 0, 0), ob(2, 100, 0)], [car('a', 5, 0), car('b', 100, 5), car('c', 500, 500)]);
  assert.deepEqual(r.map((c) => [c.obstacle.id, c.car.id]), [[1, 'a'], [2, 'b']]);
});
