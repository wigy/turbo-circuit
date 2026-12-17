import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatRaceResults, formatGameOver, formatMenu } from '../src/ui/screens.js';
import { Roster } from '../src/core/roster.js';

test('results lists advancing and eliminated players', () => {
  const roster = new Roster(3);
  roster.applyResults({ 0: 'advance', 1: 'eliminate', 2: 'advance' });
  const text = formatRaceResults(4, [0, 1, 2], roster);
  assert.match(text, /Race 4/);
  assert.match(text, /Player 1: advances/);
  assert.match(text, /Player 2: eliminated/);
  assert.match(text, /Player 3: advances/);
});

test('menu and game over text', () => {
  assert.match(formatMenu(), /1 to 3 players/);
  assert.match(formatGameOver(7), /race 7/);
});
