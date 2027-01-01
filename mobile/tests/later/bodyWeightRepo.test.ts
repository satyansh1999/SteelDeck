import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deleteRow } from '../src/db/rows.ts';
import { averages, listBodyWeights, saveBodyWeight } from '../src/repo/bodyWeightRepo.ts';
import { makePhone } from './helpers.ts';

test('one entry per day, oldest first', () => {
  const { env, db } = makePhone('a');
  saveBodyWeight(env, '2027-01-02', 75);
  assert.equal(saveBodyWeight(env, '2027-01-01', 74), 'bw-2027-01-01');
  saveBodyWeight(env, '2027-01-02', 74.5);
  assert.deepEqual(listBodyWeights(db).map((b) => [b.localDate, b.weightKg]), [['2027-01-01', 74], ['2027-01-02', 74.5]]);
});
test('delete, and save the same day again', () => {
  const { env, db } = makePhone('a');
  const id = saveBodyWeight(env, '2027-01-01', 74);
  deleteRow(env, 'body_weights', id);
  assert.equal(listBodyWeights(db).length, 0);
  saveBodyWeight(env, '2027-01-01', 73);
  assert.deepEqual(listBodyWeights(db).map((b) => b.weightKg), [73]);
});
test('impossible values are refused', () => {
  const { env } = makePhone('a');
  for (const kg of [5, 500, NaN]) assert.throws(() => saveBodyWeight(env, '2027-01-01', kg), /WEIGHT_INVALID/);
});
test('averages of the 7 days that end on each entry', () => {
  const e = (localDate: string, weightKg: number) => ({ id: localDate, localDate, weightKg });
  assert.deepEqual(averages([e('2027-01-01', 80), e('2027-01-02', 82), e('2027-01-08', 84), e('2027-01-20', 90)]).map((a) => a.value), [80, 81, 83, 90]);
  assert.deepEqual(averages([]), []);
});
