import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findsWorkout, NO_FILTER, NO_ROUTINE, setShare, type FilterSet, type WorkoutFilter } from '../src/analytics/workoutFilter.ts';
import { MUSCLES, type Muscle } from '../src/data/muscles.ts';
import { deleteRow, saveRow } from '../src/db/rows.ts';
import { filterOptions } from '../src/repo/filterRepo.ts';
import { listWorkouts } from '../src/repo/historyRepo.ts';
import { findWorkouts, foundTotals, monthTotals } from '../src/repo/historySearch.ts';
import { makePhone } from './helpers.ts';

const DAY = 86_400_000;
const filter = (change: Partial<WorkoutFilter>): WorkoutFilter => ({ ...NO_FILTER, ...change });

interface Counted extends FilterSet { weightKg: number; reps: number }
/** What the test itself remembers of each finished workout, to count without the code that is tested. */
interface Made { id: string; name: string; localDate: string; routineId: string | null; exercises: string[]; sets: Counted[] }

/** 60 workouts of mixed kinds over 5 months, with everything that must not count. */
function gym() {
  const { env, db, clock } = makePhone('a', Date.UTC(2026, 7, 1));
  const exercise = (name: string, main: Muscle, others: Muscle[], archived = 0) => ({
    id: saveRow(env, 'exercises', {
      name, primary_muscle: main, secondary_muscles: JSON.stringify(others), equipment: 'barbell', tracking: 'weight_reps', archived,
    }),
    name, primaryMuscle: main, secondaryMuscles: others,
  });
  const list = [
    exercise('Bench press', 'chest', ['triceps', 'shoulders']),
    exercise('Row', 'back', ['biceps', 'forearms']),
    exercise('Squat', 'quads', ['glutes', 'core']),
    exercise('Curl', 'biceps', [], 1),
    exercise('Dip', 'triceps', ['chest']),
  ];
  const routines = ['Push', 'Pull', 'Old'].map((name, position) => saveRow(env, 'routines', { name, position }));
  const made: Made[] = [];
  for (let n = 0; n < 60; n++) {
    clock.t += 2.5 * DAY;
    const localDate = new Date(clock.t).toISOString().slice(0, 10);
    const routineId = [...routines, null][n % 4];
    const name = n % 5 === 0 ? 'Evening' : 'Morning';
    const workout = saveRow(env, 'workouts', { name, local_date: localDate, started_at: clock.t, ended_at: n % 11 === 10 ? null : clock.t + 1000, routine_id: routineId });
    const one: Made = { id: workout, name, localDate, routineId, exercises: [], sets: [] };
    for (let k = 0; k < n % 4; k++) {
      const used = list[(n * 3 + k * 2) % list.length];
      const we = saveRow(env, 'workout_exercises', { workout_id: workout, exercise_id: used.id, position: k });
      const goneRow = (n + k) % 9 === 8;
      if (!goneRow) one.exercises.push(used.name);
      for (let position = 0; position < 5; position++) {
        const type = (['warmup', 'working', 'drop', 'working', 'working'] as const)[(position + n) % 5];
        const ticked = (n + k + position) % 6 !== 0;
        const weightKg = position === 4 ? -20 : 40 + n * 0.5;
        const reps = 5 + position;
        const set = saveRow(env, 'workout_sets', {
          workout_exercise_id: we, position, set_type: type, weight_kg: weightKg, reps, completed_at: ticked ? clock.t : null,
        });
        const goneSet = (n * 7 + position) % 8 === 7;
        if (goneSet) deleteRow(env, 'workout_sets', set);
        if (!goneRow && !goneSet && ticked && type !== 'warmup') {
          one.sets.push({ exerciseId: used.id, primaryMuscle: used.primaryMuscle, secondaryMuscles: used.secondaryMuscles, weightKg: Math.max(0, weightKg), reps });
        }
      }
      if (goneRow) deleteRow(env, 'workout_exercises', we);
    }
    if (n % 13 === 12) deleteRow(env, 'workouts', workout);
    else if (n % 11 !== 10) made.unshift(one);
  }
  deleteRow(env, 'routines', routines[2]);
  return { env, db, clock, made, ids: list.map((e) => e.id), routines };
}

test('V.3 SQL and rule find the same, also with a text', () => {
  const { db, made, ids: [bench, row, squat, curl, dip], routines: [push, pull, old] } = gym();
  const filters: Partial<WorkoutFilter>[] = [
    {},
    { from: '2026-10-01' },
    { to: '2026-10-01' },
    { from: made[20].localDate, to: made[10].localDate },
    { from: made[7].localDate, to: made[7].localDate },
    { muscles: ['chest'] },
    { muscles: ['triceps'] },
    { muscles: ['triceps', 'chest'] },
    { muscles: ['biceps', 'forearms', 'core'] },
    { muscles: ['calves'] },
    { routineIds: [push] },
    { routineIds: [NO_ROUTINE] },
    { routineIds: [pull, old, NO_ROUTINE] },
    { exerciseIds: [bench] },
    { exerciseIds: [curl, dip] },
    { exerciseIds: [bench], muscles: ['back'] },
    { exerciseIds: [bench, row, squat], muscles: ['triceps', 'back'] },
    { muscles: ['biceps'], routineIds: [push, NO_ROUTINE] },
    { muscles: ['glutes'], from: '2026-09-15', to: '2026-11-15' },
    { muscles: ['chest'], routineIds: [push, pull], exerciseIds: [dip, bench], from: '2026-09-01', to: '2026-12-01' },
    { routineIds: ['unknown'] },
    { exerciseIds: ['unknown'] },
  ];
  let found = 0;
  for (const change of filters) {
    for (const text of ['', 'evening', 'squat', 'morning row']) {
      const f = filter(change);
      const where = `${JSON.stringify(change)} "${text}"`;
      const words = text.split(' ').filter(Boolean);
      const expected = made.filter((w) => findsWorkout(f, w, w.sets)
        && words.every((word) => [w.name, ...w.exercises].some((t) => t.toLowerCase().includes(word))));
      assert.deepEqual(findWorkouts(db, text, f, 1000).map((w) => w.id), expected.map((w) => w.id), where);
      const totals = foundTotals(db, text, f);
      let sets = 0, volumeKg = 0;
      for (const s of expected.flatMap((w) => w.sets)) {
        sets += setShare(f, s);
        volumeKg += s.weightKg * s.reps * setShare(f, s);
      }
      assert.deepEqual([totals.workouts, totals.sets], [expected.length, sets], where);
      assert.ok(Math.abs(totals.volumeKg - volumeKg) < 1e-6, where);
      found += expected.length;
    }
  }
  assert.ok(found > 300, 'the data is not empty');
});

test('V.3 P12: cards and months count whole workouts, the result line only what matches', () => {
  const { env, db, clock } = makePhone('a', Date.UTC(2026, 11, 14));
  const exercise = (name: string, primary_muscle: Muscle, others: Muscle[]) => saveRow(env, 'exercises', {
    name, primary_muscle, secondary_muscles: JSON.stringify(others), equipment: 'barbell', tracking: 'weight_reps',
  });
  const bench = exercise('Bench press', 'chest', ['triceps']);
  const squat = exercise('Squat', 'quads', []);
  const workout = (local_date: string, done: [string, number, number][]) => {
    clock.t += DAY;
    const id = saveRow(env, 'workouts', { name: 'Full', local_date, started_at: clock.t, ended_at: clock.t });
    done.forEach(([exercise_id, weight_kg, reps], position) => {
      const we = saveRow(env, 'workout_exercises', { workout_id: id, exercise_id, position });
      saveRow(env, 'workout_sets', { workout_exercise_id: we, position: 0, weight_kg, reps, completed_at: clock.t });
    });
    return id;
  };
  const both = workout('2026-12-14', [[bench, 60, 10], [squat, 100, 5]]);
  workout('2026-12-15', [[squat, 100, 5]]);
  const later = workout('2027-01-02', [[bench, 62, 10]]);
  const triceps = filter({ muscles: ['triceps'] });

  assert.deepEqual(foundTotals(db, '', filter({ muscles: ['triceps'], to: '2026-12-31' })), { workouts: 1, sets: 0.5, volumeKg: 300 }, 'the example of 4.3');
  assert.deepEqual(foundTotals(db, '', triceps), { workouts: 2, sets: 1, volumeKg: 610 });
  assert.deepEqual(foundTotals(db, '', NO_FILTER), { workouts: 3, sets: 4, volumeKg: 600 + 500 + 500 + 620 });
  const cards = findWorkouts(db, '', triceps, 10);
  assert.deepEqual(cards.map((w) => w.id), [later, both]);
  assert.deepEqual(cards[1], listWorkouts(db, { limit: 10 }).find((w) => w.id === both), 'the card as without a filter');
  assert.deepEqual([...monthTotals(db, '', triceps)].sort(), [['2026-12', { workouts: 1, sets: 2 }], ['2027-01', { workouts: 1, sets: 1 }]]);

  assert.deepEqual(findWorkouts(db, '', triceps, 1).map((w) => w.id), [later], 'the limit');
  assert.equal(foundTotals(db, '', triceps).workouts, 2, 'all results, not only the loaded ones');
  assert.deepEqual(foundTotals(db, 'bench', NO_FILTER), { workouts: 2, sets: 3, volumeKg: 600 + 500 + 620 }, 'a text chooses workouts, not sets');
  assert.deepEqual(foundTotals(db, 'nothing', NO_FILTER), { workouts: 0, sets: 0, volumeKg: 0 });
  assert.deepEqual(findWorkouts(db, '', NO_FILTER, 2), findWorkouts(db, '', 2), 'the short form');
});

test('V.3 what can be chosen', () => {
  const { env, db, ids: [, row, squat, curl] } = gym();
  saveRow(env, 'routines', { name: 'New', position: 0 });
  deleteRow(env, 'routines', saveRow(env, 'routines', { name: 'Never done', position: 9 }));
  const unused = saveRow(env, 'exercises', { name: 'Unused', primary_muscle: 'core', equipment: 'other', tracking: 'duration' });
  const options = filterOptions(db);
  assert.deepEqual(options.muscles.map((m) => m.id), [...MUSCLES]);
  assert.equal(options.muscles[6].name, 'Quads');
  assert.deepEqual(options.routines.map((r) => r.name), ['Push', 'New', 'Pull', 'Old (deleted)', 'No routine']);
  assert.equal(options.routines.at(-1)?.id, NO_ROUTINE);
  assert.deepEqual(options.exercises.map((e) => e.name), ['Bench press', 'Curl', 'Dip', 'Row', 'Squat']);
  assert.ok(options.exercises.some((e) => e.id === curl), 'archived');
  assert.ok(!options.exercises.some((e) => e.id === unused));

  // Only an open workout, a warm-up, an unticked set or a deleted row: not offered.
  db.run('UPDATE workout_sets SET completed_at = NULL WHERE workout_exercise_id IN (SELECT id FROM workout_exercises WHERE exercise_id = ?)', [squat]);
  db.run(`UPDATE workout_sets SET set_type = 'warmup' WHERE workout_exercise_id IN (SELECT id FROM workout_exercises WHERE exercise_id = ?)`, [row]);
  assert.deepEqual(filterOptions(db).exercises.map((e) => e.name), ['Bench press', 'Curl', 'Dip']);
  db.run('UPDATE workouts SET ended_at = NULL');
  assert.deepEqual(filterOptions(db).exercises, []);
  assert.deepEqual(filterOptions(db).routines.map((r) => r.name), ['Push', 'New', 'Pull', 'No routine']);
});
