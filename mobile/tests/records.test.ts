import assert from 'node:assert/strict';
import { test } from 'node:test';
import { recordTimeline, repMaxTable, repRanges } from '../src/analytics/records.ts';
import type { DoneSet } from '../src/analytics/strength.ts';

const s = (weightKg: number, reps: number, localDate: string): DoneSet =>
  ({ weightKg, reps, durationS: 0, localDate, workoutId: `w-${localDate}`, completedAt: Date.parse(localDate) });
const A = '2027-01-01', B = '2027-01-08', C = '2027-01-15';

test('recordTimeline: one event per set that broke a record, oldest first', () => {
  const events = recordTimeline([s(60, 8, A), s(60, 9, A), s(60, 9, B), s(65, 5, C)]);
  assert.deepEqual(events, [
    { localDate: A, workoutId: `w-${A}`, weightKg: 60, reps: 9, kinds: ['e1rm', 'reps_at_weight'] },
    { localDate: C, workoutId: `w-${C}`, weightKg: 65, reps: 5, kinds: ['weight'] },
  ]);
  assert.deepEqual(recordTimeline([]), []);
});
test('repMaxTable: best weight for at least that many reps', () => {
  const table = repMaxTable([s(60, 8, A), s(70, 3, B), s(70, 3, C), s(50, 15, C)]);
  assert.equal(table.length, 12);
  assert.deepEqual(table[0], { reps: 1, weightKg: 70, localDate: B }); // the first day it was lifted
  assert.deepEqual(table[2], { reps: 3, weightKg: 70, localDate: B });
  assert.deepEqual(table[3], { reps: 4, weightKg: 60, localDate: A });
  assert.deepEqual(table[11], { reps: 12, weightKg: 50, localDate: C });
});
test('repMaxTable leaves out rep counts that were never reached', () => {
  assert.deepEqual(repMaxTable([s(60, 2, A)]).map((r) => r.reps), [1, 2]);
  assert.deepEqual(repMaxTable([]), []);
});
test('repRanges counts sets', () => {
  assert.deepEqual(repRanges([s(80, 1, A), s(80, 5, A), s(60, 6, A), s(60, 12, A), s(40, 13, A), s(0, 0, A)]), { low: 2, middle: 2, high: 1 });
});
