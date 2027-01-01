import assert from 'node:assert/strict';
import { test } from 'node:test';
import { exportCsv } from '../src/backup/csv.ts';
import { seedExercises } from '../src/data/seedExercises.ts';
import { saveRow } from '../src/db/rows.ts';
import { addWorkout, makePhone } from './helpers.ts';

const HEAD = 'date,workout,exercise,set,type,weight_kg,reps,seconds,rpe,workout_notes\r\n';
function phone() { const p = makePhone('a'); seedExercises(p.db); return p; }

test('empty database: only the first line', () => assert.equal(exportCsv(phone().db), HEAD));
test('ticked sets of finished workouts, oldest first', () => {
  const { env, db, clock } = phone();
  clock.t += 5000;
  const b = addWorkout(env, 'ex-bench-press', [[60, 8], [62.5, 6], [65, 4]], '2027-01-02');
  saveRow(env, 'workout_sets', { id: b.setIds[1], rpe: 8.5 });
  saveRow(env, 'workout_sets', { id: b.setIds[2], completed_at: null });
  clock.t -= 5000;
  addWorkout(env, 'ex-squat', [[80, 5]], '2027-01-01');
  const open = addWorkout(env, 'ex-dip', [[0, 9]], '2027-01-03');
  saveRow(env, 'workouts', { id: open.workout, ended_at: null });
  assert.equal(exportCsv(db), HEAD
    + '2027-01-01,Push,Squat,1,working,80,5,,,\r\n'
    + '2027-01-02,Push,Bench press,1,working,60,8,,,\r\n'
    + '2027-01-02,Push,Bench press,2,working,62.5,6,,8.5,\r\n');
});
test('commas, quotes, line breaks and formulas in text', () => {
  const { env, db } = phone();
  const { workout } = addWorkout(env, 'ex-pull-up', [[-20, 8]]);
  saveRow(env, 'workouts', { id: workout, name: 'Pull, "heavy"', notes: '=1+1\nok' });
  assert.equal(exportCsv(db), HEAD + '2027-01-01,"Pull, ""heavy""",Pull-up,1,working,-20,8,,,"\'=1+1\nok"\r\n');
});
