// Two rows with different ids that are the same thing: made by hand on two phones, or by hand before the
// starter exercises had them. One stays. Which one must not depend on the phone, so that two phones that
// swap their files end with the same rows: nothing in here may look at the clock or at the device.
import { nameKey } from '../data/nameKey.ts';
import { removeTakenStarters } from '../data/seedExercises.ts';
import type { Row } from '../db/db.ts';
import { getSetting, saveRow, setSetting, type Env } from '../db/rows.ts';
import { bringBackChanged, followMerged, mergeInto, ROUTINE_FAMILY, successorOf, WORKOUT_FAMILY } from './merging.ts';

/** The setting of the tab Progress with the id of an exercise. */
const EXERCISE_SETTING = 'progress_exercise';

/** Rows with the same key, only where there are two or more. */
function groups(rows: Row[], keyOf: (row: Row) => string): Row[][] {
  const byKey = new Map<string, Row[]>();
  for (const row of rows) {
    const key = keyOf(row);
    const group = byKey.get(key);
    if (group) group.push(row);
    else byKey.set(key, [row]);
  }
  return [...byKey.values()].filter((group) => group.length > 1);
}

/** The one that stays is first: the older one, for the same time the one with the smaller id. */
function olderFirst(a: Row, b: Row): number {
  return (a.created_at as number) - (b.created_at as number) || ((a.id as string) < (b.id as string) ? -1 : 1);
}

function mergeExercises(env: Env): number {
  const all = env.db.all<Row>('SELECT * FROM exercises WHERE deleted_at IS NULL');
  let merged = 0;
  for (const group of groups(all, (e) => JSON.stringify([nameKey(e.name as string), e.tracking]))) {
    // is_custom = 0 is a starter exercise.
    const [stays, ...others] = group.sort((a, b) => (a.is_custom as number) - (b.is_custom as number) || olderFirst(a, b));
    const typed = others.find((e) => (e.updated_at as number) > 0);
    if (stays.updated_at === 0 && typed) {
      const { primary_muscle, secondary_muscles, equipment, notes, archived, updated_at } = typed;
      // As old as what the user has typed, so that of two phones the later one wins.
      saveRow({ ...env, now: () => updated_at as number }, 'exercises',
        { id: stays.id, primary_muscle, secondary_muscles, equipment, notes, archived });
      stays.notes = notes;
    }
    for (const gone of others) mergeInto(env, 'exercises', gone, stays);
    merged += others.length;
  }
  return merged;
}

/** The rows below each parent, in their order. */
function childrenOf(rows: Row[], column: string): (id: string) => Row[] {
  const byParent = new Map<string, Row[]>();
  for (const row of rows) {
    const list = byParent.get(row[column] as string);
    if (list) list.push(row);
    else byParent.set(row[column] as string, [row]);
  }
  return (id) => byParent.get(id) ?? [];
}

function mergeRoutines(env: Env): number {
  const routines = env.db.all<Row>('SELECT * FROM routines WHERE deleted_at IS NULL');
  if (routines.length < 2) return 0;
  const exercisesOf = childrenOf(env.db.all<Row>('SELECT * FROM routine_exercises WHERE deleted_at IS NULL ORDER BY position, id'), 'routine_id');
  const keyOf = (r: Row) => JSON.stringify([nameKey(r.name as string),
    exercisesOf(r.id as string).map((e) => [e.exercise_id, e.target_sets, e.rep_min, e.rep_max])]);
  return mergeGroups(env, 'routines', groups(routines, keyOf));
}

function mergeWorkouts(env: Env): number {
  // Only those with the same times can be the same, so the sets of all others need not be read.
  const sameTime = groups(
    env.db.all<Row>('SELECT * FROM workouts WHERE ended_at IS NOT NULL AND deleted_at IS NULL'),
    (w) => JSON.stringify([w.local_date, w.started_at, w.ended_at]));
  const setsOf = (id: string) => env.db.all<Row>('SELECT * FROM workout_sets WHERE workout_exercise_id = ? AND deleted_at IS NULL ORDER BY position, id', [id])
    .map((s) => [s.set_type, s.weight_kg, s.reps, s.duration_s, s.rpe, s.completed_at !== null]);
  const keyOf = (w: Row) => JSON.stringify(
    env.db.all<Row>('SELECT * FROM workout_exercises WHERE workout_id = ? AND deleted_at IS NULL ORDER BY position, id', [w.id])
      // A note is a value, too: with another one both workouts stay.
      .map((we) => [we.exercise_id, we.notes || null, setsOf(we.id as string)]));
  return sameTime.reduce((merged, workouts) => merged + mergeGroups(env, 'workouts', groups(workouts, keyOf)), 0);
}

function mergeGroups(env: Env, table: 'routines' | 'workouts', found: Row[][]): number {
  let merged = 0;
  for (const group of found) {
    const [stays, ...others] = group.sort(olderFirst);
    for (const gone of others) mergeInto(env, table, gone, stays);
    merged += others.length;
  }
  return merged;
}

/**
 * Merges what is there twice. Returns how many went. Must run inside a transaction.
 * imported: workouts as well. Only an import can make two of the same.
 */
export function mergeDuplicates(env: Env, { imported }: { imported: boolean }): number {
  bringBackChanged(env, ROUTINE_FAMILY);
  if (imported) bringBackChanged(env, WORKOUT_FAMILY);
  // The exercises first: only then two routines with them are the same.
  let merged = mergeExercises(env);
  followMerged(env, 'exercises');
  if (imported) removeTakenStarters(env.db);
  merged += mergeRoutines(env);
  followMerged(env, 'routines');
  if (imported) merged += mergeWorkouts(env);

  const remembered = getSetting(env.db, EXERCISE_SETTING);
  const now = remembered && successorOf(env, 'exercises', remembered);
  if (now && now !== remembered) setSetting(env.db, EXERCISE_SETTING, now);
  return merged;
}

/** At every start, after the starter exercises. Never throws: with a double the app is still better than without a start. */
export function mergeAtStart(env: Env): void {
  try {
    env.db.transaction(() => mergeDuplicates(env, { imported: false }));
  } catch {
    // Rolled back. The next start tries it again.
  }
}
