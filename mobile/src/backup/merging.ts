// How a row gives way to another one that is the same thing. Nothing is lost: the row stays, marked as
// deleted, and remembers which one took its place. duplicates.ts decides which rows are the same.
import type { Row } from '../db/db.ts';
import { deleteRow, saveRow, type Env, type SyncedTable } from '../db/rows.ts';

/** `deleted_at` of a merged row and what belonged to it. No real time, so it is not in "Recently deleted". */
const MERGED = 1;
/** The first line of the notes of a merged row: which one took its place. It gets to other phones with the row. */
const POINTER = 'merged into ';

/**
 * saveRow then makes a row only one step newer than it was. That is enough to win over every older file,
 * but a later change on another phone still wins, and no workout looks changed since the last backup.
 */
export const quiet = (env: Env): Env => ({ ...env, now: () => MERGED });

export function mergeInto(env: Env, table: 'exercises' | 'routines' | 'workouts', gone: Row, stays: Row): void {
  const quietly = quiet(env);
  if (!stays.notes && gone.notes) {
    stays.notes = gone.notes;
    saveRow(quietly, table, { id: stays.id, notes: gone.notes });
  }
  saveRow(quietly, table, { id: gone.id, notes: `${POINTER}${stays.id}\n${gone.notes ?? ''}` });
  deleteRow(quietly, table, gone.id as string);
}

function readPointer(row: Row | null): { id: string; notes: string | null } | null {
  if (row?.deleted_at !== MERGED || typeof row.notes !== 'string' || !row.notes.startsWith(POINTER)) return null;
  const [first, ...rest] = row.notes.split('\n');
  return { id: first.slice(POINTER.length), notes: rest.join('\n') || null };
}

/** The row that took the place of this one, or the same id if none did. */
export function successorOf(env: Env, table: 'exercises' | 'routines', id: string): string {
  const seen = new Set<string>();
  let now = id;
  // A file that was changed by hand could lead in a circle.
  while (!seen.has(now)) {
    seen.add(now);
    const next = readPointer(env.db.get<Row>(`SELECT deleted_at, notes FROM ${table} WHERE id = ?`, [now]))?.id;
    if (!next || !env.db.get(`SELECT 1 FROM ${table} WHERE id = ?`, [next])) return now;
    now = next;
  }
  return id;
}

const REFERENCES = {
  exercises: [['routine_exercises', 'exercise_id'], ['workout_exercises', 'exercise_id']],
  routines: [['workouts', 'routine_id']],
} as const;

/** Everything that points to a merged row, also deleted rows, points to its successor afterwards. */
export function followMerged(env: Env, parent: 'exercises' | 'routines'): void {
  for (const [table, column] of REFERENCES[parent]) {
    const rows = env.db.all<{ id: string; target: string }>(
      `SELECT c.id, c.${column} AS target FROM ${parent} p JOIN ${table} c ON c.${column} = p.id WHERE p.deleted_at = ${MERGED}`);
    for (const { id, target } of rows) {
      const successor = successorOf(env, parent, target);
      if (successor !== target) saveRow(quiet(env), table, { id, [column]: successor });
    }
  }
}

type Family = readonly (readonly [child: SyncedTable, column: string, parent: SyncedTable])[];
export const ROUTINE_FAMILY: Family = [['routine_exercises', 'routine_id', 'routines']];
export const WORKOUT_FAMILY: Family = [
  ['workout_exercises', 'workout_id', 'workouts'], ['workout_sets', 'workout_exercise_id', 'workout_exercises'],
];

/**
 * Another phone has changed a part of something after it was merged here, for example one set. Then all
 * of it comes back, so that the change is not lost. If it is still the same thing, it is merged again.
 */
export function bringBackChanged(env: Env, family: Family): void {
  for (let found = true; found;) {
    found = false;
    for (const [child, column, parent] of family) {
      const rows = env.db.all<{ parentId: string; childId: string; live: number }>(`
        SELECT p.id AS parentId, c.id AS childId, c.deleted_at IS NULL AS live FROM ${child} c JOIN ${parent} p ON p.id = c.${column}
        WHERE (p.deleted_at = ${MERGED} AND c.deleted_at IS NULL) OR (p.deleted_at IS NULL AND c.deleted_at = ${MERGED})`);
      const gone = new Map(rows.map((r) => (r.live ? [r.parentId, parent] : [r.childId, child])));
      for (const [id, table] of gone) {
        const row = env.db.get<Row>(`SELECT * FROM ${table} WHERE id = ?`, [id])!;
        const pointer = readPointer(row);
        saveRow(quiet(env), table, { id, deleted_at: null, ...(pointer ? { notes: pointer.notes } : {}) });
        found = true;
      }
    }
  }
}
