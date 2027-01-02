import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, e1rm, isStalled, recordsBroken, sessionPoints, suggestNext, volume, weekStart, type DoneSet } from '../src/analytics/strength.ts';

const s = (weightKg: number, reps: number, localDate = '2027-01-01', workoutId = localDate): DoneSet =>
  ({ weightKg, reps, durationS: 0, localDate, workoutId, completedAt: Date.parse(localDate) });

test('e1rm', () => {
  assert.equal(e1rm(100, 1), 100);
  assert.equal(Math.round(e1rm(100, 5)! * 10) / 10, 116.7);
  assert.equal(e1rm(100, 13), null);
  assert.equal(e1rm(0, 5), null);
  assert.equal(e1rm(100, 0), null);
});
test('volume', () => {
  assert.equal(volume([s(60, 8), s(50, 10)]), 980);
  assert.equal(volume([s(-20, 8)]), 0);
});
test('session points: one per workout, oldest first', () => {
  const p = sessionPoints([s(70, 5, '2027-01-08'), s(60, 8), s(65, 6)]);
  assert.deepEqual(p.map((x) => [x.localDate, x.topWeightKg, x.volumeKg, x.sets]), [['2027-01-01', 65, 870, 2], ['2027-01-08', 70, 350, 1]]);
});
test('records', () => {
  assert.deepEqual(recordsBroken(s(60, 8), []), []);
  assert.deepEqual(recordsBroken(s(62.5, 8), [s(60, 8)]), ['weight', 'e1rm']);
  assert.deepEqual(recordsBroken(s(60, 9), [s(60, 8)]), ['e1rm', 'reps_at_weight']);
  assert.deepEqual(recordsBroken(s(70, 1), [s(60, 8)]), ['weight']);
  assert.deepEqual(recordsBroken(s(60, 8), [s(60, 8)]), []);
});
test('stalled', () => {
  const pts = (w: number[], start: string) => sessionPoints(w.map((x, i) => s(x, 5, addDays(start, i * 7))));
  assert.equal(isStalled([...pts([100], '2026-10-01'), ...pts([95, 100, 100, 97.5], '2026-12-05')], '2027-01-01'), true);
  assert.equal(isStalled([...pts([100], '2026-10-01'), ...pts([95, 100, 100, 102.5], '2026-12-05')], '2027-01-01'), false);
  assert.equal(isStalled(pts([100, 100, 100, 100], '2026-12-05'), '2027-01-01'), false);
});
test('next target', () => {
  assert.deepEqual(suggestNext([s(60, 12), s(60, 12)], 8, 12, 2.5), { weightKg: 62.5, reps: 8, reason: 'add_weight' });
  assert.deepEqual(suggestNext([s(60, 12), s(60, 10)], 8, 12, 2.5), { weightKg: 60, reps: 11, reason: 'add_rep' });
  assert.deepEqual(suggestNext([s(60, 6)], 8, 12, 2.5), { weightKg: 60, reps: 8, reason: 'repeat' });
  assert.equal(suggestNext([], 8, 12, 2.5), null);
});
test('weeks start on Monday, also across a year', () => {
  assert.equal(weekStart('2027-01-01'), '2026-12-28');
  assert.equal(weekStart('2027-01-03'), '2026-12-28');
  assert.equal(weekStart('2027-01-04'), '2027-01-04');
  assert.equal(addDays('2027-02-28', 1), '2027-03-01');
});
