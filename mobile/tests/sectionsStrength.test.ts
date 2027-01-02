import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shownRecords } from '../src/analytics/records.ts';
import { bucketsOf } from '../src/analytics/progressTime.ts';
import { e1rm } from '../src/analytics/strength.ts';
import { deleteRow } from '../src/db/rows.ts';
import { readAnalysis, readAnalysisData } from '../src/repo/analysisRepo.ts';
import { doneSets } from '../src/repo/statsRepo.ts';
import { recordsOf } from '../src/analytics/sections/records.ts';
import { saveSettings } from '../src/settings.ts';
import { emptyPhone, EXERCISES, filter, full, input, mixedPhone, plainShare, ready, TODAY } from './sectionsHelpers.ts';

type Phone = ReturnType<typeof emptyPhone>;
const strength = (db: Phone['db'], change: Parameters<typeof input>[0] = {}) => full(ready(readAnalysis(db, input(change))).strength);
const only = (id: string) => ({ filter: filter({ exerciseIds: [id] }) });
const values = (db: Phone['db'], id: string) => strength(db, only(id)).rows[0].points.map((p) => p.value).filter((v) => v !== null);

test('V.6 weight: the best estimate of each week, gaps, kg and lb', () => {
  const { db, add } = emptyPhone();
  add('2026-10-06', [['bench', [[60, 10], [70, 1], [30, 20]]]]);
  const one = strength(db).rows[0];
  assert.deepEqual([one.number?.value, one.detail, one.line], ['80', 'Do it in one more week and you see a line here', false]);
  assert.equal(strength(db, { time: '6m' }).rows[0].detail, 'Do it in one more month and you see a line here');
  add('2026-10-20', [['bench', [[30, 20]]]]);
  add('2026-12-15', [['bench', [[65, 10]]]]);
  add('2026-12-16', [['bench', [[62.5, 12]]]]);
  const row = strength(db).rows[0];
  assert.deepEqual(row.points.flatMap((p) => (p.value === null ? [] : [[p.label, p.value]])), [['5 Oct', 80], ['14 Dec', 87.5]], 'too many reps are a gap, not 0');
  assert.deepEqual([row.number, row.detail, row.less, row.line], [{ value: '87.5', unit: 'kg', spoken: '87.5 kilograms' }, '+7.5 kg since 5 Oct', false, true]);
  assert.equal(row.spoken, 'Bench press, 87.5 kilograms, 7.5 kilograms more since 5 Oct');
  assert.equal(row.points[10].spoken, 'Week of 14 Dec 2026, 87.5 kilograms');
  assert.equal(strength(db, { time: '6m' }).rows[0].detail, '+7.5 kg since October 2026');
  saveSettings(db, { unit: 'lb' });
  const lb = strength(db).rows[0];
  assert.deepEqual([lb.number?.value, lb.detail], ['192.9', '+16.5 lb since 5 Oct'], '192.9 less 176.4');
});

test('V.6 a low running week is no loss', () => {
  const { env, db, add } = emptyPhone();
  add('2026-12-15', [['bench', [[60, 10]]]]);
  const light = add(TODAY, [['bench', [[40, 10]]]]);
  const row = strength(db).rows[0];
  assert.deepEqual([row.number?.value, row.detail, row.line], ['80', 'Week of 14 Dec 2026', true]);
  add('2026-12-22', [['bench', [[57, 10]]]]);
  assert.deepEqual([strength(db).rows[0].number?.value, strength(db).rows[0].detail, strength(db).rows[0].less], ['76', '-4 kg since 14 Dec', true], 'a full week may be lower');
  deleteRow(env, 'workouts', light);
  add(TODAY, [['bench', [[60, 10]]]]);
  assert.deepEqual([strength(db).rows[0].number?.value, strength(db).rows[0].detail], ['80', 'No change since 14 Dec']);
});

test('V.6 body weight and time', () => {
  const { db, add } = emptyPhone();
  add('2026-12-01', [['pullup', [[0, 8], [0, 6]]], ['dip', [[-20, 8]]], ['plank', [{ seconds: 75 }, { seconds: 60 }]]]);
  add('2026-12-15', [['pullup', [[0, 9]]], ['dip', [[-15, 6], [-20, 12]]], ['plank', [{ seconds: 90 }, {}]]]);
  assert.deepEqual([values(db, 'pullup'), values(db, 'dip'), values(db, 'plank')], [[8, 9], [-20, -15], [75, 90]]);
  const text = (id: string) => { const { number, detail, measure } = strength(db, only(id)).rows[0]; return [number?.value, number?.unit, detail, measure]; };
  assert.deepEqual(text('pullup'), ['9', 'reps', '+1 rep since 30 Nov', 'reps']);
  assert.deepEqual(text('dip'), ['-15', 'kg', '+5 kg since 30 Nov', 'added_weight']);
  assert.deepEqual(text('plank'), ['1:30', undefined, '+0:15 since 30 Nov', 'duration']);
  assert.equal(strength(db, only('plank')).rows[0].points[10].spoken, 'Week of 14 Dec 2026, 1 minute 30 seconds');
  add('2026-12-22', [['pullup', [[5, 5]]]]);
  assert.deepEqual([values(db, 'pullup'), text('pullup').slice(0, 3)], [[0, 0, 5], ['+5', 'kg', '+5 kg since 30 Nov']]);
});

test('V.6 which exercises', () => {
  const { db, add } = emptyPhone();
  add('2026-12-01', [['bench', [[60, 5]]], ['row', [[60, 5]]], ['curl', [[20, 20]]], ['squat', [[90, 5]]], ['plank', [{ seconds: 60 }]], ['pullup', [[0, 5]]]]);
  add('2026-12-02', [['curl', [[20, 20]]], ['squat', [[90, 5]]], ['squat', [[90, 5]]]]);
  const { rows, drawn } = strength(db);
  assert.deepEqual(rows.map((r) => r.name), ['curl', 'Squat', 'Barbell row', 'Bench press', 'Plank'], 'most workouts, then by name; twice in one workout is once');
  assert.deepEqual([rows[0].number, rows[0].detail, drawn], [null, 'No sets to compare in this time', 'squat'], 'one without a value is not drawn at first');
  assert.equal(strength(db, { exerciseId: 'pullup' }).drawn, 'squat', 'not listed');
  const chosen = strength(db, { filter: filter({ exerciseIds: ['pullup', 'bench', 'row', 'squat', 'plank', 'curl'] }) });
  assert.equal(chosen.rows.length, 6, 'all that were chosen');
  add('2026-08-01', [['dip', [[0, 5]]]]);
  const old = strength(db, { filter: filter({ exerciseIds: ['dip', 'bench'] }) }).rows;
  assert.deepEqual(old.map((r) => [r.key, r.number?.value, r.see === null]), [['bench', '70', false], ['dip', undefined, true]]);
  assert.deepEqual(strength(db, { filter: filter({ muscles: ['biceps'] }) }).rows.map((r) => r.key), ['curl', 'row', 'pullup'], 'also as secondary muscle');
  assert.deepEqual(ready(readAnalysis(db, input(only('curl')))).strength, { state: 'empty', text: 'No sets to compare in this time' });
});

test('V.6 the same as the best of a simple look at all sets', () => {
  const { db, workouts } = mixedPhone(170, 2.5, 9);
  const f = filter({ exerciseIds: EXERCISES.map((e) => e.id) });
  for (const time of ['3m', 'all'] as const) {
    const buckets = bucketsOf(time, TODAY, workouts[0].date);
    for (const row of strength(db, { time, filter: f }).rows) {
      if (row.tracking !== 'weight_reps') continue;
      const expected = buckets.map((b) => {
        const best = workouts.filter((w) => w.date >= b.from && w.date <= b.to).flatMap((w) => w.sets)
          .filter((s) => s.exercise.id === row.key && s.reps <= 12).map((s) => e1rm(s.kg, s.reps) ?? 0);
        return best.length ? Math.round(Math.max(...best) * 10) / 10 : null;
      });
      assert.deepEqual(row.points.map((p) => p.value), expected);
    }
  }
});

test('V.7 the same records as shownRecords for each exercise', () => {
  for (const seed of [1, 2, 3]) {
    const { db, workouts } = mixedPhone(170, 2.5, 12, seed);
    // doneSets also counts the open workout of today.
    db.run("DELETE FROM workout_sets WHERE workout_exercise_id IN (SELECT we.id FROM workout_exercises we JOIN workouts w ON w.id = we.workout_id WHERE w.ended_at IS NULL)");
    const mine = recordsOf(readAnalysisData(db).workouts);
    let found = 0;
    for (const { id, tracking } of EXERCISES) {
      const events = shownRecords(doneSets(db, id), tracking);
      const expected = [...new Set(events.map((e) => e.workoutId))].reverse().map((workout) => {
        const ofOne = events.filter((e) => e.workoutId === workout);
        const estimate = (e: { weightKg: number; reps: number }) => (tracking === 'weight_reps' ? e1rm(e.weightKg, e.reps) ?? 0 : 0);
        const top = Math.max(...ofOne.map(estimate));
        const shown = top === 0 ? ofOne[ofOne.length - 1] : ofOne.find((e) => estimate(e) === top)!;
        return [workout, shown.weightKg, shown.reps];
      });
      assert.deepEqual(mine.filter((r) => r.set.exercise.exerciseId === id).map((r) => [r.workout.id, r.set.weightKg, r.set.reps]), expected, `${id}, ${seed}`);
      found += expected.length;
    }
    assert.ok(found > 30 && mine.length === found);
    // Time and filter only choose from them.
    for (const time of ['4w', '12m'] as const) {
      for (const f of [filter({}), filter({ muscles: ['triceps'], routineIds: ['push', 'pull'] })]) {
        const { from } = bucketsOf(time, TODAY, workouts[0].date)[0];
        const expected = mine.filter(({ workout, set }) => workout.localDate >= from && (!f.routineIds.length || f.routineIds.includes(workout.routineId ?? 'none'))
          && plainShare(f, { ...workouts[0].sets[0], exercise: EXERCISES.find((e) => e.id === set.exercise.exerciseId)! }) > 0);
        const section = ready(readAnalysis(db, input({ time, filter: f }))).records;
        assert.deepEqual(section.state === 'ready' ? section.rows.map((r) => r.key) : [], expected.map((r) => `${r.workout.id}-${r.set.exercise.exerciseId}`));
      }
    }
  }
});

test('V.7 the texts of the records', () => {
  const { db, add } = emptyPhone();
  add('2026-08-03', [['bench', [[60, 8]]], ['pullup', [[0, 5]]], ['plank', [{ seconds: 30 }]]]);
  const records = (change = {}) => ready(readAnalysis(db, input(change))).records;
  assert.deepEqual(records({ time: 'all' }), { state: 'empty', text: 'No new record in this time' }, 'the first workout is only a start');
  const last = add('2026-12-31', [['bench', [[62.5, 8], [65, 6], [70, 15]]], ['pullup', [[2.5, 4], [0, 6]]], ['plank', [{ seconds: 60 }]]]);
  const section = full(records());
  assert.deepEqual([section.number, section.more], [{ value: '2', unit: 'records', spoken: '2 records' }, null]);
  assert.deepEqual(section.rows[0], {
    key: `${last}-bench`, exerciseId: 'bench', workoutId: last, name: 'Bench press', text: '62.5 kg × 8', day: 'Thu, 31 Dec 2026',
    spoken: 'Bench press, 62.5 kilograms, 8 reps, Thu, 31 Dec 2026',
  });
  assert.deepEqual([section.rows[1].text, section.rows[1].spoken], ['6 reps', 'Pull-up, 6 reps, Thu, 31 Dec 2026'], 'without estimates the last one');
  for (let i = 0; i < 5; i++) add(`2027-01-0${i < 2 ? 1 : 2}`, [['bench', [[80 + i, 5]]]]);
  assert.equal(full(records()).more, 'Show all 7');
  assert.equal(full(records()).rows[0].text, '84 kg × 5', 'newest first');
});
