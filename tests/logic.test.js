import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  splitShift, manualToSegments, validateManual, localParts, minutes,
  fmtDuration, fmtDate, weekday, monthRange, inRange, parseBackup,
} from '../logic.js';

test('splitShift same day', () =>
  assert.deepEqual(splitShift('2026-10-03', '09:17', '2026-10-03', '11:45'),
    [{ date: '2026-10-03', start: '09:17', end: '11:45' }]));

test('splitShift crosses midnight', () =>
  assert.deepEqual(splitShift('2026-10-10', '22:00', '2026-10-11', '01:30'), [
    { date: '2026-10-10', start: '22:00', end: '23:59' },
    { date: '2026-10-11', start: '00:00', end: '01:30' },
  ]));

test('splitShift drops empty tail', () =>
  assert.deepEqual(splitShift('2026-10-10', '22:00', '2026-10-11', '00:00'),
    [{ date: '2026-10-10', start: '22:00', end: '23:59' }]));

test('splitShift spans several days', () => {
  const s = splitShift('2026-10-10', '22:00', '2026-10-12', '08:00');
  assert.equal(s.length, 3);
  assert.deepEqual(s[1], { date: '2026-10-11', start: '00:00', end: '23:59' });
});

test('splitShift crosses month/year', () =>
  assert.equal(splitShift('2026-12-31', '23:00', '2027-01-01', '01:00')[1].date, '2027-01-01'));

test('manualToSegments end before start = next day', () =>
  assert.deepEqual(manualToSegments('2026-10-10', '22:00', '01:30'), [
    { date: '2026-10-10', start: '22:00', end: '23:59' },
    { date: '2026-10-11', start: '00:00', end: '01:30' },
  ]));

test('validateManual', () => {
  assert.equal(validateManual('2026-10-10', '09:00', '11:00'), null);
  assert.ok(validateManual('', '09:00', '11:00'));
  assert.ok(validateManual('2026-10-10', '', '11:00'));
  assert.ok(validateManual('2026-10-10', '09:00', '09:00'));
});

test('localParts uses local time', () =>
  assert.deepEqual(localParts(new Date(2026, 0, 5, 7, 3)), { date: '2026-01-05', time: '07:03' }));

test('minutes + fmtDuration', () => {
  assert.equal(fmtDuration(minutes('21:50', '23:59')), '2:09');
  assert.equal(fmtDuration(1762), '29:22');
});

test('fmtDate + weekday', () => {
  assert.equal(fmtDate('2026-10-02'), '02/10');
  assert.equal(weekday('2026-10-03'), 'sáb');
  assert.equal(weekday('2026-10-11'), 'dom');
});

test('monthRange', () =>
  assert.deepEqual(monthRange(new Date(2027, 1, 10)), { from: '2027-02-01', to: '2027-02-28' }));

test('inRange filters and sorts', () => {
  const e = [
    { id: 'a', date: '2026-10-12', start: '09:40', end: '12:00' },
    { id: 'b', date: '2026-11-01', start: '10:00', end: '11:00' },
    { id: 'c', date: '2026-10-12', start: '08:00', end: '09:00' },
    { id: 'd', date: '2026-10-02', start: '21:50', end: '23:59' },
  ];
  assert.deepEqual(inRange(e, '2026-10-01', '2026-10-31').map(x => x.id), ['d', 'c', 'a']);
});

test('parseBackup accepts valid', () => {
  const entries = [{ id: 'a', date: '2026-10-02', start: '21:50', end: '23:59' }];
  assert.deepEqual(parseBackup(JSON.stringify({ app: 'plantao', version: 1, entries })), entries);
});

test('parseBackup rejects', () => {
  for (const bad of [
    'not json',
    '{"app":"x","entries":[]}',
    '{"app":"plantao","entries":{}}',
    '{"app":"plantao","entries":[{"id":"a","date":"2026-10-02","start":"9h","end":"10:00"}]}',
    'null',
  ]) assert.throws(() => parseBackup(bad), /Arquivo de backup inválido/, bad);
});

test('splitShift never yields a zero-length 23:59 row', () => {
  assert.deepEqual(splitShift('2026-10-10', '23:59', '2026-10-11', '00:00'), []);
  assert.deepEqual(manualToSegments('2026-10-10', '23:59', '00:30'),
    [{ date: '2026-10-11', start: '00:00', end: '00:30' }]);
});
