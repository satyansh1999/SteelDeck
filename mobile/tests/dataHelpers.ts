import { mergeAtStart } from '../src/backup/duplicates.ts';
import { SEED_EXERCISES, seedExercises } from '../src/data/seedExercises.ts';
import type { Row } from '../src/db/db.ts';
import { SYNCED_TABLES, applyIncoming, saveRow, toRecord, type Env } from '../src/db/rows.ts';
import { addWorkout, makePhone } from './helpers.ts';

export type Phone = ReturnType<typeof makePhone>;

/** The starter exercises of 2.1. The list only grows at its end. */
export const OLD = SEED_EXERCISES.slice(0, SEED_EXERCISES.findIndex(([id]) => id === 'ex-decline-bench-press'))
  .map((seed) => (seed[0] === 'ex-wrist-curl' ? [seed[0], 'Wrist curl', ...seed.slice(2)] : seed) as typeof seed);

/** A phone that still has version 2.1. */
export function oldPhone(name: string, at = 1_000_000): Phone {
  const p = makePhone(name, at);
  for (const [id, title, muscle, secondary, equipment, tracking = 'weight_reps'] of OLD) {
    p.db.run(`INSERT INTO exercises (id, name, primary_muscle, secondary_muscles, equipment, tracking, is_custom, created_at, updated_at, updated_by, dirty)
      VALUES (?, ?, ?, ?, ?, ?, 0, 0, 0, '', 0)`, [id, title, muscle, JSON.stringify(secondary), equipment, tracking]);
  }
  return p;
}

/** What a start of 2.2 does. */
export function start(env: Env): void {
  seedExercises(env.db);
  mergeAtStart(env);
}

export function newPhone(name: string, at = 1_000_000): Phone {
  const p = makePhone(name, at);
  start(p.env);
  return p;
}

/** As 2.1 writes and reads a file: nothing is merged. */
export function oldExport({ db, clock }: Phone): string {
  const records = SYNCED_TABLES.flatMap((t) => db.all<Row>(`SELECT * FROM ${t} WHERE updated_at > 0`).map((r) => toRecord(t, r, 1)));
  return JSON.stringify({ app: 'ironbook', schemaVersion: 1, exportedAt: clock.t, records });
}
export function oldImport({ env, db }: Phone, text: string): number {
  return db.transaction(() => applyIncoming(env, JSON.parse(text).records, true));
}

export function own(env: Env, name: string, over: Row = {}): string {
  return saveRow(env, 'exercises', {
    name, primary_muscle: 'quads', secondary_muscles: '["core"]', equipment: 'other', tracking: 'weight_reps', is_custom: 1, ...over,
  });
}

/** A workout that no other one equals: each has its own time. */
export function train(p: Phone, exerciseId: string, sets: [number, number][] = [[20, 10]]) {
  p.clock.t += 1000;
  return addWorkout(p.env, exerciseId, sets);
}

/** The same workout with other ids. */
export function copyOf({ env, db }: Phone, workout: string, over: Row = {}): string {
  const id = saveRow(env, 'workouts', { ...db.get<Row>('SELECT * FROM workouts WHERE id = ?', [workout])!, id: env.newId(), ...over });
  for (const we of db.all<Row>('SELECT * FROM workout_exercises WHERE workout_id = ?', [workout])) {
    const weId = saveRow(env, 'workout_exercises', { ...we, id: env.newId(), workout_id: id });
    for (const s of db.all<Row>('SELECT * FROM workout_sets WHERE workout_exercise_id = ?', [we.id])) {
      saveRow(env, 'workout_sets', { ...s, id: env.newId(), workout_exercise_id: weId });
    }
  }
  return id;
}

export const setIdsOf = ({ db }: Phone, workout: string): string[] => db.all<{ id: string }>(
  'SELECT s.id FROM workout_sets s JOIN workout_exercises we ON we.id = s.workout_exercise_id WHERE we.workout_id = ? ORDER BY we.position, s.position', [workout]).map((s) => s.id);

/** All rows that are not deleted, in full but for the flag of the later sync. */
export function liveRows({ db }: Phone) {
  return Object.fromEntries(SYNCED_TABLES.map((t) =>
    [t, db.all(`SELECT * FROM ${t} WHERE deleted_at IS NULL ORDER BY id`).map(({ dirty: _dirty, ...row }) => row)]));
}
