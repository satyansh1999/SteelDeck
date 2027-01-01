import assert from 'node:assert/strict';
import { test } from 'node:test';
import { perWeek, weekStreak } from '../src/analytics/consistency.ts';
import { SEED_EXERCISES, seedExercises } from '../src/data/seedExercises.ts';
import { deleteRow, saveRow } from '../src/db/rows.ts';
import { doneSets, previousSets, weeklyMuscleSets, workoutDates } from '../src/repo/statsRepo.ts';
import { countPending } from '../src/db/rows.ts';
import { addWorkout, makePhone } from './helpers.ts';

const BENCH = 'ex-bench-press';
function phone() { const p = makePhone('a'); seedExercises(p.db); return p; }

test('seed: unique ids and names, runs twice, is not uploaded, keeps edits', () => {
  assert.equal(new Set(SEED_EXERCISES.map((e) => e[0])).size, SEED_EXERCISES.length);
  assert.equal(new Set(SEED_EXERCISES.map((e) => e[1])).size, SEED_EXERCISES.length);
  const { db, env } = phone();
  assert.equal(countPending(env), 0);
  saveRow(env, 'exercises', { id: BENCH, name: 'Flat bench' });
  seedExercises(db);
  assert.equal(db.get('SELECT name FROM exercises WHERE id = ?', [BENCH])!.name, 'Flat bench');
  assert.equal(db.all('SELECT id FROM exercises').length, SEED_EXERCISES.length);
});

test('doneSets leaves out warm-ups, unticked and deleted sets', () => {
  const { db, env } = phone();
  const { setIds } = addWorkout(env, BENCH, [[40, 10], [60, 8], [60, 7], [60, 6]]);
  saveRow(env, 'workout_sets', { id: setIds[0], set_type: 'warmup' });
  saveRow(env, 'workout_sets', { id: setIds[2], completed_at: null });
  deleteRow(env, 'workout_sets', setIds[3]);
  assert.deepEqual(doneSets(db, BENCH).map((s) => [s.weightKg, s.reps]), [[60, 8]]);
});

test('doneSets leaves out deleted workouts', () => {
  const { db, env } = phone();
  const { workout } = addWorkout(env, BENCH, [[60, 8]]);
  deleteRow(env, 'workouts', workout);
  assert.deepEqual(doneSets(db, BENCH), []);
});

test('previousSets: the latest earlier finished workout, not the current or an empty one', () => {
  const { db, env, clock } = phone();
  addWorkout(env, BENCH, [[50, 10]], '2026-12-01');
  clock.t += 1000; addWorkout(env, BENCH, [[40, 10], [60, 8]], '2026-12-08');
  clock.t += 1000; const empty = addWorkout(env, BENCH, [[70, 1]], '2026-12-10');
  saveRow(env, 'workout_sets', { id: empty.setIds[0], completed_at: null });
  clock.t += 1000; const now = addWorkout(env, BENCH, [[62.5, 8]], '2026-12-15');
  assert.deepEqual(previousSets(db, BENCH, now.workout).map((s) => [s.weightKg, s.reps]), [[40, 10], [60, 8]]);
  assert.deepEqual(previousSets(db, 'ex-squat', now.workout), []);
  // Looking at an old workout shows what came before it.
  const first = db.get<{ id: string }>("SELECT id FROM workouts WHERE local_date = '2026-12-08'")!.id;
  assert.deepEqual(previousSets(db, BENCH, first).map((s) => s.weightKg), [50]);
});

test('weekly sets: main muscle 1, secondary 0.5', () => {
  const { db, env } = phone();
  addWorkout(env, BENCH, [[60, 8], [60, 8]], '2027-01-03'); // Sunday
  addWorkout(env, 'ex-triceps-pushdown', [[20, 10]], '2027-01-04'); // Monday, next week
  const w = weeklyMuscleSets(db, '2026-12-28', '2027-01-10');
  assert.deepEqual(Object.fromEntries(w.get('2026-12-28')!), { chest: 2, triceps: 1, shoulders: 1 });
  assert.deepEqual(Object.fromEntries(w.get('2027-01-04')!), { triceps: 1 });
});

test('workoutDates, perWeek and streak', () => {
  const { db, env } = phone();
  for (const d of ['2026-12-15', '2026-12-17', '2026-12-22', '2026-12-24', '2026-12-29']) addWorkout(env, BENCH, [[60, 8]], d);
  const dates = workoutDates(db, '2026-12-01', '2026-12-31');
  assert.equal(dates.length, 5);
  assert.deepEqual(perWeek(dates, '2026-12-14', '2027-01-01').map((x) => x.count), [2, 2, 1]);
  assert.equal(weekStreak(dates, 2, '2027-01-01'), 2); // this week still has 1 of 2
  assert.equal(weekStreak([...dates, '2027-01-01'], 2, '2027-01-01'), 3);
  assert.equal(weekStreak(dates, 2, '2027-01-04'), 0); // last week ended with 1
  assert.equal(weekStreak([], 2, '2027-01-01'), 0);
});

test('three years of data: every question is answered fast', () => {
  const { db, env, clock } = phone();
  db.transaction(() => {
    for (let i = 0; i < 600; i++) {
      clock.t += 1000;
      const date = new Date(Date.UTC(2024, 0, 1) + i * 1.8 * 864e5).toISOString().slice(0, 10);
      addWorkout(env, BENCH, Array.from({ length: 20 }, () => [60, 8] as [number, number]), date);
    }
  });
  const t = performance.now();
  doneSets(db, BENCH); weeklyMuscleSets(db, '2024-01-01', '2027-01-01'); previousSets(db, BENCH, 'x');
  assert.ok(performance.now() - t < 500, `${performance.now() - t} ms`);
});
