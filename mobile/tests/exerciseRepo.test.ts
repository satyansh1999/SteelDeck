import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SEED_EXERCISES, seedExercises } from '../src/data/seedExercises.ts';
import { getExercise, listExercises, saveExercise, setArchived, type ExerciseInput } from '../src/repo/exerciseRepo.ts';
import { addWorkout, makePhone } from './helpers.ts';

const phone = () => { const p = makePhone('a'); seedExercises(p.db); return p; };
const input = (over: Partial<ExerciseInput> = {}): ExerciseInput =>
  ({ name: 'Landmine press', primaryMuscle: 'shoulders', secondaryMuscles: ['chest'], equipment: 'barbell', tracking: 'weight_reps', ...over });

test('lists all exercises by name', () => {
  const list = listExercises(phone().db);
  assert.equal(list.length, SEED_EXERCISES.length);
  assert.equal(list[0].name, 'Ab wheel');
  assert.deepEqual(list.find((e) => e.id === 'ex-bench-press')!.secondaryMuscles, ['triceps', 'shoulders']);
});
test('search ignores case and spaces around, muscle filters the main muscle', () => {
  const { db } = phone();
  assert.ok(listExercises(db, { search: '  BENCH ' }).length >= 4);
  assert.ok(listExercises(db, { muscle: 'calves' }).every((e) => e.primaryMuscle === 'calves'));
  assert.equal(listExercises(db, { search: '100%' }).length, 0);
});
test('creates and edits a custom exercise', () => {
  const { env, db } = phone();
  const id = saveExercise(env, input({ name: '  Landmine press ' }));
  assert.equal(getExercise(db, id)!.name, 'Landmine press');
  assert.equal(getExercise(db, id)!.isCustom, true);
  assert.equal(saveExercise(env, input({ id, name: 'Landmine', secondaryMuscles: ['shoulders', 'triceps'] })), id);
  assert.equal(getExercise(db, id)!.name, 'Landmine');
  assert.deepEqual(getExercise(db, id)!.secondaryMuscles, ['triceps']); // the main muscle is not also a secondary one
});
test('editing a starter exercise keeps isCustom false', () => {
  const { env, db } = phone();
  saveExercise(env, input({ id: 'ex-squat', name: 'Back squat', primaryMuscle: 'quads' }));
  assert.equal(getExercise(db, 'ex-squat')!.isCustom, false);
});
test('name rules', () => {
  const { env } = phone();
  assert.throws(() => saveExercise(env, input({ name: '  ' })), /NAME_REQUIRED/);
  assert.throws(() => saveExercise(env, input({ name: 'bench PRESS' })), /NAME_EXISTS/);
});
test('tracking cannot change once the exercise was used', () => {
  const { env } = phone();
  const id = saveExercise(env, input());
  saveExercise(env, input({ id, tracking: 'duration' }));
  addWorkout(env, id, [[20, 8]]);
  assert.throws(() => saveExercise(env, input({ id })), /TRACKING_IN_USE/);
});
test('archived exercises are hidden unless asked for', () => {
  const { env, db } = phone();
  setArchived(env, 'ex-squat', true);
  assert.equal(listExercises(db).some((e) => e.id === 'ex-squat'), false);
  assert.equal(listExercises(db, { includeArchived: true }).find((e) => e.id === 'ex-squat')!.archived, true);
  setArchived(env, 'ex-squat', false);
  assert.equal(listExercises(db).some((e) => e.id === 'ex-squat'), true);
});
