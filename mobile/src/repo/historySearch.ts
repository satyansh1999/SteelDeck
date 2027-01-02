import type { FoundTotals } from '../analytics/filterTexts.ts';
import { NO_FILTER, NO_ROUTINE, setShare, type WorkoutFilter } from '../analytics/workoutFilter.ts';
import type { Muscle } from '../data/muscles.ts';
import type { Db } from '../db/db.ts';
import type { WorkoutSummary } from './historyRepo.ts';

export interface MonthTotal { workouts: number; sets: number }
interface Condition { sql: string; params: string[] }

const marks = (list: readonly string[]) => list.map(() => '?').join(', ');

/** Every word must be found in the workout (name, note) or in one of its exercises (name, note). */
function matchingText(text: string): Condition {
  const words = text.trim().split(/\s+/).filter(Boolean);
  return {
    sql: words.map(() => `AND (w.name LIKE ? ESCAPE '\\' OR w.notes LIKE ? ESCAPE '\\' OR EXISTS (
      SELECT 1 FROM workout_exercises x JOIN exercises e ON e.id = x.exercise_id
      WHERE x.workout_id = w.id AND x.deleted_at IS NULL AND (e.name LIKE ? ESCAPE '\\' OR x.notes LIKE ? ESCAPE '\\')))`).join(' '),
    params: words.flatMap((word) => Array<string>(4).fill(`%${word.replace(/[\\%_]/g, '\\$&')}%`)),
  };
}

// The same conditions as in listWorkouts.
const COUNTED = `s.deleted_at IS NULL AND s.completed_at IS NOT NULL AND s.set_type <> 'warmup'`;
const VOLUME = 'COALESCE(SUM(MAX(COALESCE(s.weight_kg, 0), 0) * COALESCE(s.reps, 0)), 0)';

/**
 * The share of every exercise that the filter lets through, null if it asks for no muscle and no exercise.
 * Main and secondary muscles belong to the exercise, so all its sets have the same share.
 */
function sharesOf(db: Db, filter: WorkoutFilter): Map<string, number> | null {
  if (filter.muscles.length === 0 && filter.exerciseIds.length === 0) return null;
  const rows = db.all<{ id: string; main: Muscle; others: string }>('SELECT id, primary_muscle AS main, secondary_muscles AS others FROM exercises');
  const shares = rows.map((r): [string, number] =>
    [r.id, setShare(filter, { exerciseId: r.id, primaryMuscle: r.main, secondaryMuscles: JSON.parse(r.others) as Muscle[] })]);
  return new Map(shares.filter(([, share]) => share > 0));
}

/** Like findsWorkout, and every word of `text`. For a query with `workouts w`. */
function matching(text: string, filter: WorkoutFilter, shares: Map<string, number> | null): Condition {
  const words = matchingText(text);
  const sql = ['w.ended_at IS NOT NULL AND w.deleted_at IS NULL', words.sql];
  const params = [...words.params];
  const add = (condition: string, values: readonly string[]) => {
    sql.push(`AND ${condition}`);
    params.push(...values);
  };
  if (filter.from !== null) add('w.local_date >= ?', [filter.from]);
  if (filter.to !== null) add('w.local_date <= ?', [filter.to]);
  if (filter.routineIds.length > 0) add(`COALESCE(w.routine_id, '${NO_ROUTINE}') IN (${marks(filter.routineIds)})`, filter.routineIds);
  if (shares) {
    const ids = [...shares.keys()];
    add(`EXISTS (SELECT 1 FROM workout_exercises we JOIN workout_sets s ON s.workout_exercise_id = we.id AND ${COUNTED}
      WHERE we.workout_id = w.id AND we.deleted_at IS NULL AND we.exercise_id IN (${marks(ids)}))`, ids);
  }
  return { sql: sql.join(' '), params };
}

/**
 * Like listWorkouts, but only those with all words of `text` and what the filter asks for.
 * The filter chooses workouts; the numbers of each are those of the whole workout.
 */
export function findWorkouts(db: Db, text: string, limit: number): WorkoutSummary[];
export function findWorkouts(db: Db, text: string, filter: WorkoutFilter, limit: number): WorkoutSummary[];
export function findWorkouts(db: Db, text: string, ...rest: [number] | [WorkoutFilter, number]): WorkoutSummary[] {
  const [filter, limit] = rest.length === 1 ? [NO_FILTER, rest[0]] : rest;
  const { sql, params } = matching(text, filter, sharesOf(db, filter));
  // The limit comes first, so that only the sets of the listed workouts are added up.
  const rows = db.all<Omit<WorkoutSummary, 'exercises' | 'durationS'> & { endedAt: number }>(`
    SELECT w.id, w.name, w.local_date AS localDate, w.started_at AS startedAt, w.ended_at AS endedAt,
      COUNT(s.id) AS sets, ${VOLUME} AS volumeKg
    FROM (SELECT * FROM workouts w WHERE ${sql} ORDER BY w.started_at DESC, w.id LIMIT ?) w
    LEFT JOIN workout_exercises we ON we.workout_id = w.id AND we.deleted_at IS NULL
    LEFT JOIN workout_sets s ON s.workout_exercise_id = we.id AND ${COUNTED}
    GROUP BY w.id ORDER BY w.started_at DESC, w.id`, [...params, limit]);
  return rows.map(({ endedAt, ...w }) => ({
    ...w,
    durationS: Math.round((endedAt - w.startedAt) / 1000),
    exercises: db.all<{ name: string }>(`SELECT e.name FROM workout_exercises we JOIN exercises e ON e.id = we.exercise_id
      WHERE we.workout_id = ? AND we.deleted_at IS NULL ORDER BY we.position`, [w.id]).map((e) => e.name),
  }));
}

/** By month, "2027-01", of the workouts that findWorkouts finds without a limit. Whole workouts. */
export function monthTotals(db: Db, text: string, filter: WorkoutFilter = NO_FILTER): Map<string, MonthTotal> {
  const { sql, params } = matching(text, filter, sharesOf(db, filter));
  const rows = db.all<MonthTotal & { month: string }>(`
    SELECT substr(w.local_date, 1, 7) AS month, COUNT(DISTINCT w.id) AS workouts, COUNT(s.id) AS sets
    FROM workouts w
    LEFT JOIN workout_exercises we ON we.workout_id = w.id AND we.deleted_at IS NULL
    LEFT JOIN workout_sets s ON s.workout_exercise_id = we.id AND ${COUNTED}
    WHERE ${sql} GROUP BY month`, params);
  return new Map(rows.map(({ month, workouts, sets }) => [month, { workouts, sets }]));
}

/** For the line above the results: all workouts that are found, but only their sets that match, each with its share. */
export function foundTotals(db: Db, text: string, filter: WorkoutFilter): FoundTotals {
  const shares = sharesOf(db, filter);
  const { sql, params } = matching(text, filter, shares);
  const workouts = db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM workouts w WHERE ${sql}`, params)?.n ?? 0;
  // CROSS JOIN keeps this order in SQLite: each workout is checked once, not once for each of its sets.
  const rows = db.all<{ id: string; sets: number; volumeKg: number }>(`
    SELECT we.exercise_id AS id, COUNT(*) AS sets, ${VOLUME} AS volumeKg
    FROM workouts w
    CROSS JOIN workout_exercises we ON we.workout_id = w.id AND we.deleted_at IS NULL
    CROSS JOIN workout_sets s ON s.workout_exercise_id = we.id AND ${COUNTED}
    WHERE ${sql} GROUP BY we.exercise_id`, params);
  const total = { workouts, sets: 0, volumeKg: 0 };
  for (const row of rows) {
    const share = shares ? shares.get(row.id) ?? 0 : 1;
    total.sets += row.sets * share;
    total.volumeKg += row.volumeKg * share;
  }
  return total;
}
