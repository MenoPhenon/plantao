import { test } from 'node:test';
import assert from 'node:assert/strict';

// minimal localStorage stand-in; failNext makes the next setItem throw (quota / private mode)
const mem = new Map();
let failNext = false;
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { if (failNext) { failNext = false; throw new Error('quota'); } mem.set(k, v); },
  removeItem: k => mem.delete(k),
};
const store = await import('../store.js');

test('replaceEntry keeps the original row if the write fails', () => {
  store.saveEntries([{ id: 'a', date: '2026-10-10', start: '09:00', end: '10:00' }]);
  failNext = true;
  assert.throws(() => store.replaceEntry('a', [{ date: '2026-10-10', start: '09:00', end: '11:00' }]));
  assert.deepEqual(store.loadEntries().map(e => e.id), ['a']);
});

test('replaceEntry swaps the row for the new segments', () => {
  store.saveEntries([{ id: 'a', date: '2026-10-10', start: '09:00', end: '10:00' }]);
  store.replaceEntry('a', [{ date: '2026-10-10', start: '22:00', end: '23:59' }, { date: '2026-10-11', start: '00:00', end: '01:00' }]);
  assert.deepEqual(store.loadEntries().map(e => e.start), ['22:00', '00:00']);
});
