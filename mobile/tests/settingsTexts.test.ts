import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkSets, deletedText, goalText, restoredText, restoreError } from '../src/components/settings/settingsTexts.ts';

test('one and many', () => {
  assert.deepEqual([goalText(1), goalText(3)], ['1 workout a week', '3 workouts a week']);
  assert.deepEqual([deletedText(0), deletedText(1), deletedText(2)], ['0 workouts', '1 workout', '2 workouts']);
  assert.deepEqual([restoredText(0), restoredText(1), restoredText(5)],
    ['Everything was already there', '1 entry was restored', '5 entries were restored']);
});

test('the sets are saved only as two whole numbers in the right order', () => {
  assert.deepEqual(checkSets(' 8 ', '16'), { min: 8, max: 16 });
  assert.deepEqual(checkSets('12', '12'), { min: 12, max: 12 });
  const wrong = 'Enter a whole number from 1';
  for (const text of ['', '0', '-3', '2.5', '2,5', 'x', '99999999999999999999']) {
    assert.deepEqual(checkSets(text, '20'), { errors: { min: wrong, max: undefined } }, text);
    assert.deepEqual(checkSets('10', text), { errors: { min: undefined, max: wrong } }, text);
  }
  assert.deepEqual(checkSets('', ''), { errors: { min: wrong, max: wrong } });
  assert.deepEqual(checkSets('21', '20'), { errors: { min: "The first number can't be larger than the second" } });
});

test('each error of a restore has its own text', () => {
  const texts = ['NOT_A_BACKUP', 'BACKUP_TOO_NEW', 'FILE_TOO_LARGE', 'disk full'].map((code) => restoreError(new Error(code)));
  assert.equal(new Set(texts).size, 4);
  assert.equal(restoreError('no error object'), texts[3]);
});
