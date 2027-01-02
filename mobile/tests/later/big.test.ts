import assert from 'node:assert/strict';
import { test } from 'node:test';
import { recordTimeline } from '../src/analytics/records.ts';
import { seedExercises } from '../src/data/seedExercises.ts';
import { saveRow } from '../src/db/rows.ts';
import { listWorkouts } from '../src/repo/historyRepo.ts';
import { doneSets, weeklyMuscleSets } from '../src/repo/statsRepo.ts';
import { makePhone } from './helpers.ts';

test('600 workouts, 14400 sets: every screen has its data in time', () => {
  const { env, db, clock } = makePhone('a');
  seedExercises(db);
  const exercises = ['ex-bench-press', 'ex-squat', 'ex-deadlift', 'ex-overhead-press', 'ex-lat-pulldown', 'ex-leg-press'];
  db.transaction(() => {
    for (let i = 0; i < 600; i++) {
      clock.t += 1000;
      const local_date = new Date(Date.UTC(2024, 0, 1) + Math.floor(i * 1.8) * 864e5).toISOString().slice(0, 10);
      const w = saveRow(env, 'workouts', { name: 'W', local_date, started_at: clock.t, ended_at: clock.t });
      exercises.forEach((exercise_id, position) => {
        const we = saveRow(env, 'workout_exercises', { workout_id: w, exercise_id, position });
        for (let s = 0; s < 4; s++) saveRow(env, 'workout_sets', { workout_exercise_id: we, position: s, weight_kg: 60 + (i % 40), reps: 5 + s, completed_at: clock.t });
      });
    }
  });
  const time = (name: string, limit: number, fn: () => unknown) => {
    const t = performance.now(); fn();
    const ms = performance.now() - t;
    assert.ok(ms < limit, `${name}: ${Math.round(ms)} ms`);
  };
  time('listWorkouts', 150, () => listWorkouts(db, { limit: 30 }));
  time('weeklyMuscleSets', 150, () => weeklyMuscleSets(db, '2026-11-01', '2026-12-31'));
  time('doneSets', 150, () => assert.equal(doneSets(db, 'ex-squat').length, 2400));
  time('recordTimeline', 300, () => recordTimeline(doneSets(db, 'ex-squat')));
});
