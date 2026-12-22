import { test } from 'node:test';
import assert from 'node:assert/strict';
import { skyAt } from '../logic.js';

test('skyAt picks the phase at each boundary', () => {
  const phases = [0, 4.99, 5, 7, 16.99, 17, 19, 23.99].map(h => skyAt(h).phase);
  assert.deepEqual(phases, ['night', 'night', 'dawn', 'day', 'day', 'dusk', 'night', 'night']);
});

test('skyAt moves sun and moon from rise (0) to set (1)', () => {
  assert.deepEqual([6, 12, 18, 0].map(h => [skyAt(h).orb, skyAt(h).t]),
    [['sun', 0], ['sun', .5], ['moon', 0], ['moon', .5]]);
});
