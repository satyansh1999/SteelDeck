import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatDuration, formatWeight, fromKg, localDateOf, parseNumber, toKg } from '../src/format/format.ts';

test('weights go to pounds and back without drift', () => {
  for (let lb = 2.5; lb <= 500; lb += 2.5) assert.equal(fromKg(toKg(lb, 'lb'), 'lb'), lb);
  assert.equal(formatWeight(62.5, 'kg'), '62.5 kg');
  assert.equal(formatWeight(60, 'kg'), '60 kg');
  assert.equal(formatWeight(100, 'lb'), '220.46 lb');
});
test('parseNumber', () => {
  assert.deepEqual(['62.5', '62,5', ' 8 ', '-20', '0', '7.', '', ' ', 'abc', '1.2.3', '-'].map(parseNumber),
    [62.5, 62.5, 8, -20, 0, 7, null, null, null, null, null]);
});
test('formatDuration', () => assert.deepEqual([0, 5, 75, 3675, -3].map(formatDuration), ['0:00', '0:05', '1:15', '1:01:15', '0:00']));
test('localDateOf uses the calendar of the phone', () => {
  assert.equal(localDateOf(new Date(2027, 0, 1, 0, 5).getTime()), '2027-01-01');
  assert.equal(localDateOf(new Date(2027, 0, 1, 23, 55).getTime()), '2027-01-01');
});
