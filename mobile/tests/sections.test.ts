import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bucketsOf } from '../src/analytics/progressTime.ts';
import { deleteRow, saveRow } from '../src/db/rows.ts';
import { readAnalysis } from '../src/repo/analysisRepo.ts';
import { readThisWeek } from '../src/repo/thisWeek.ts';
import { saveSettings } from '../src/settings.ts';
import { countPlain, emptyPhone, filter, FILTERS, full, input, mixedPhone, ready, TODAY } from './sectionsHelpers.ts';

const near = (a: number, b: number, text?: string) => assert.ok(Math.abs(a - b) < 0.011, `${text ?? ''}: ${a} is not ${b}`);

test('V.4 what counts', () => {
  const { env, db, add } = emptyPhone();
  assert.deepEqual(readAnalysis(db, input()), { state: 'no_workouts' });
  add('2026-10-06', [['bench', [[60, 8]]], ['squat', [[100, 5]]]]);
  const kept = add('2026-12-15', [['bench', [[60, 10], { kg: 50, reps: 10, type: 'drop' }]], ['squat', [[100, 6]]]], { routine: 'push' });
  const read = () => readAnalysis(db, input());
  const before = read();
  const { volume, muscles } = ready(before);
  assert.equal(full(volume).points.find((p) => p.label === '14 Dec')?.value, 60 * 10 + 50 * 10 + 100 * 6, 'the drop set and the archived squat count');
  near(full(muscles).rows.find((r) => r.key === 'chest')!.value, Math.round((3 / 12) * 10) / 10);

  add(TODAY, [['bench', [[200, 10]]]], { open: true });
  assert.deepEqual(read(), before, 'an open workout');
  const gone = add('2026-12-16', [['bench', [[200, 10]]]]);
  deleteRow(env, 'workouts', gone);
  assert.deepEqual(read(), before, 'a deleted workout');
  const we = saveRow(env, 'workout_exercises', { workout_id: kept, exercise_id: 'row', position: 5 });
  const set = (values: Record<string, string | number | null>) =>
    saveRow(env, 'workout_sets', { workout_exercise_id: we, position: 0, weight_kg: 300, reps: 10, completed_at: env.now(), ...values });
  set({ set_type: 'warmup' });
  set({ completed_at: null });
  deleteRow(env, 'workout_sets', set({}));
  assert.deepEqual(read(), before, 'a warm-up, an unticked and a deleted set');
  set({});
  assert.notDeepEqual(read(), before);
  deleteRow(env, 'workout_exercises', we);
  assert.deepEqual(read(), before, 'a deleted exercise of the workout');

  add('2026-12-17', []);
  assert.equal(full(ready(read()).workouts).total, 3, 'a workout without a counted set is still a workout');
});

test('V.5 workouts and volume are the same as counted one by one', () => {
  const { db, workouts } = mixedPhone(170, 2.5, 9);
  for (const time of ['4w', '3m', '6m', '12m', 'all'] as const) {
    const buckets = bucketsOf(time, TODAY, workouts[0].date);
    for (const f of FILTERS) {
      const expected = buckets.map((b) => countPlain(workouts, f, b.from, b.to));
      const analysis = readAnalysis(db, input({ time, filter: f }));
      if (expected.every((e) => e.workouts === 0)) { assert.equal(analysis.state, 'nothing_found'); continue; }
      const sections = ready(analysis);
      const shown = full(sections.workouts);
      assert.deepEqual(shown.points.map((p) => p.value), expected.map((e) => e.workouts));
      assert.equal(shown.total, expected.reduce((n, e) => n + e.workouts, 0));
      const over = expected.filter((_, i) => i < buckets.length - 1);
      if (over.length >= 2) near(shown.average!, over.reduce((n, e) => n + e.workouts, 0) / over.length, time);
      if (expected.every((e) => e.volumeKg === 0)) { assert.equal(sections.volume.state, 'empty'); continue; }
      full(sections.volume).points.forEach((p, i) => near(p.value!, expected[i].volumeKg, `${time} ${JSON.stringify(f)}`));
    }
  }
});

test('V.5 the average', () => {
  const { env, db, add } = emptyPhone();
  add('2026-12-22', [['bench', [[60, 10]]]]);
  const workouts = () => full(ready(readAnalysis(db, input())).workouts);
  const volume = () => full(ready(readAnalysis(db, input())).volume);
  assert.deepEqual([workouts().average, workouts().detail], [null, null], 'one full week is no average');
  assert.deepEqual(workouts().number, { value: '1', unit: 'workout', spoken: '1 workout' });
  const first = add('2026-12-08', [['bench', [[40, 10]]]]);
  add(TODAY, [['bench', [[90, 10]]]]);
  assert.equal(workouts().average, 2 / 3, 'the empty week counts, this week and those before the first workout do not');
  assert.equal(workouts().detail, '0.7 a week on average');
  assert.deepEqual([volume().number.value, volume().number.unit, volume().detail], ['1,900', 'kg', '333 kg a week on average']);
  const points = workouts().points;
  assert.equal(points.length, 13);
  assert.deepEqual(points.at(-1), {
    key: 'week-2026-12-28', label: '28 Dec', detail: 'This week so far', spoken: 'This week so far, 1 workout', value: 1, running: true,
    number: { value: '1', unit: 'workout', spoken: '1 workout' }, see: filter({ from: '2026-12-28', to: '2027-01-03' }),
  });
  assert.equal(points[0].see, null, 'nothing is behind a 0');
  assert.equal(full(ready(readAnalysis(db, input({ time: '6m' }))).workouts).average, null, 'December is the only full month');
  deleteRow(env, 'workouts', first);
  saveSettings(db, { unit: 'lb' });
  assert.equal(volume().points.at(-1)?.value, 1984.16);
  assert.equal(volume().number.spoken, '3,307 pounds');
});

test('V.5 help from a machine is no volume', () => {
  const { db, add } = emptyPhone();
  add('2026-12-22', [['dip', [[-20, 10]]], ['plank', [{ seconds: 60 }]]]);
  assert.deepEqual(ready(readAnalysis(db, input())).volume, { state: 'empty', text: 'These workouts have no weight to add up' });
  add('2026-12-23', [['dip', [[-20, 10], [5, 10]]]]);
  assert.equal(full(ready(readAnalysis(db, input())).volume).total, 50);
});

test('V.5 this week is the same as on the first tab', () => {
  const { db } = mixedPhone(60, 1.4, 9);
  const week = readThisWeek(db, TODAY)!;
  const { workouts, volume } = ready(readAnalysis(db, input()));
  assert.ok(week.count > 1);
  assert.equal(full(workouts).points.at(-1)?.value, week.count);
  near(full(volume).points.at(-1)?.value ?? 0, week.volumeKg);
});

test('V.5 goal and weeks in a row', () => {
  const { db, add } = emptyPhone();
  for (const date of ['2026-12-07', '2026-12-09', '2026-12-14', '2026-12-16', '2026-12-21', '2026-12-23']) add(date, [['bench', [[60, 8]]]], { routine: 'push' });
  const read = (change: Parameters<typeof input>[0] = {}) => full(ready(readAnalysis(db, input(change))).workouts);
  assert.deepEqual([read().goal, read().note], [3, null]);
  saveSettings(db, { weeklyGoal: 2 });
  assert.deepEqual([read().goal, read().note], [2, '3 weeks in a row with 2 workouts']);
  saveSettings(db, { weeklyGoal: 1 });
  assert.equal(read({ time: '4w' }).note, '3 weeks in a row with 1 workout');
  assert.deepEqual([read({ time: '6m' }).goal, read({ time: '6m' }).note], [null, null], 'a week has no place in months');
  for (const change of [{ routineIds: ['push'] }, { muscles: ['chest' as const] }, { exerciseIds: ['bench'] }]) {
    const { goal, note } = read({ filter: filter(change) });
    assert.deepEqual([goal, note], [null, null]);
  }
});

test('P15 nothing to see', () => {
  const { db, add } = emptyPhone();
  add('2026-08-03', [['bench', [[60, 8]]]], { routine: 'push' });
  const empty = ready(readAnalysis(db, input({ time: '4w' })));
  assert.deepEqual(Object.values(empty).map((s) => (s.state === 'empty' ? s.text : s.state)), [
    'No workouts in this time', 'No workouts in this time', 'No sets to compare in this time', 'No new record in this time',
    'No sets in this time', 'No sets for Chest in this time', 'About the same as before',
    'No sets with reps in this time', 'No sets in this time', 'No workouts in this time', 'No sets in this time', 'No workouts in this time', 'No sets in this time',
  ]);
  assert.equal(readAnalysis(db, input({ time: '4w', filter: filter({ routineIds: ['push'] }) })).state, 'nothing_found');
  assert.equal(readAnalysis(db, input({ time: 'all', filter: filter({ routineIds: ['pull'] }) })).state, 'nothing_found');
  const all = readAnalysis(db, input({ time: 'all' }));
  assert.ok(all.state === 'ready');
  assert.deepEqual([all.kind, all.from, all.to, all.timeText], ['month', '2026-08-01', '2027-01-31', 'All']);
});

test('broken remembered choices are as at first', () => {
  const { db } = mixedPhone(60, 1.4, 9);
  const at = (exerciseId: string | null, muscle: string | null, f = filter({})) => ready(readAnalysis(db, input({ exerciseId, muscle, filter: f })));
  assert.deepEqual(at('gone', 'tail'), at(null, null));
  assert.equal(at(null, 'core').muscle_time.muscle, 'core');
  assert.equal(at(null, 'core', filter({ muscles: ['back'] })).muscle_time.muscle, 'back', 'not offered with this filter');
  const rows = full(at(null, null).strength).rows;
  assert.equal(full(at(rows[3].key, null).strength).drawn, rows[3].key);
});
