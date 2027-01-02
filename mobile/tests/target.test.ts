import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DoneSet } from '../src/analytics/strength.ts';
import { targetFor } from '../src/analytics/target.ts';

const s = (weightKg: number, reps: number, workoutId: string, day: number): DoneSet =>
  ({ weightKg, reps, durationS: 0, workoutId, localDate: `2027-01-0${day}`, completedAt: day * 1000 });

test('nothing to go by', () => {
  assert.equal(targetFor([], 'now', 8, 12, 2.5), null);
  assert.equal(targetFor([s(60, 8, 'now', 5)], 'now', 8, 12, 2.5), null);
});
test('the newest other workout counts', () => {
  const sets = [s(50, 12, 'w1', 1), s(60, 12, 'w2', 3), s(60, 12, 'w2', 3), s(20, 5, 'now', 5)];
  assert.deepEqual(targetFor(sets, 'now', 8, 12, 2.5), { weightKg: 62.5, reps: 8, reason: 'add_weight' });
});
