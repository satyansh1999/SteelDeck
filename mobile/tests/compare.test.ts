import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compareWithBefore } from '../src/analytics/compare.ts';
import type { SessionPoint } from '../src/analytics/strength.ts';

const p = (workoutId: string, volumeKg: number, bestE1rm: number | null): SessionPoint =>
  ({ workoutId, localDate: '2027-01-01', topWeightKg: 60, bestE1rm, volumeKg, bestReps: 8, totalReps: 8, bestDurationS: 0, sets: 1 });
const points = [p('a', 1000, 80), p('b', 1200, 82.5), p('c', 900, null)];

test('unknown workout', () => assert.equal(compareWithBefore(points, 'x'), null));
test('first workout', () => assert.deepEqual(compareWithBefore(points, 'a'), { now: points[0], before: null, volumeDiffKg: 0, e1rmDiffKg: null }));
test('compares with the one directly before', () => {
  assert.deepEqual(compareWithBefore(points, 'b'), { now: points[1], before: points[0], volumeDiffKg: 200, e1rmDiffKg: 2.5 });
  assert.deepEqual(compareWithBefore(points, 'c'), { now: points[2], before: points[1], volumeDiffKg: -300, e1rmDiffKg: null });
});
