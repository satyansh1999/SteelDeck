import type { Db } from './db.ts';

// Every table with your data has these columns, so that a backend can be added
// later without touching old data. Times are epoch milliseconds (UTC).
//   dirty = 1  the row has a change that no backend has yet (version 1: always)
const SYNC = `
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  updated_by TEXT NOT NULL,
  deleted_at INTEGER,
  dirty INTEGER NOT NULL DEFAULT 1`;

// RULES: only ADD to this list. Never edit or remove a migration that has been
// on a phone. Never DROP a table or column that holds workout history.
export const MIGRATIONS: string[] = [
  // 1: first version
  `
  CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);

  CREATE TABLE exercises (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    primary_muscle TEXT NOT NULL,
    secondary_muscles TEXT NOT NULL DEFAULT '[]',
    equipment TEXT NOT NULL,
    tracking TEXT NOT NULL CHECK (tracking IN ('weight_reps','bodyweight_reps','duration')),
    is_custom INTEGER NOT NULL DEFAULT 1,
    archived INTEGER NOT NULL DEFAULT 0,
    notes TEXT,
    ${SYNC}
  );

  CREATE TABLE routines (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    position INTEGER NOT NULL,
    notes TEXT,
    ${SYNC}
  );

  CREATE TABLE routine_exercises (
    id TEXT PRIMARY KEY,
    routine_id TEXT NOT NULL REFERENCES routines(id),
    exercise_id TEXT NOT NULL REFERENCES exercises(id),
    position INTEGER NOT NULL,
    target_sets INTEGER NOT NULL DEFAULT 3,
    rep_min INTEGER,
    rep_max INTEGER,
    rest_seconds INTEGER,
    ${SYNC}
  );

  CREATE TABLE workouts (
    id TEXT PRIMARY KEY,
    routine_id TEXT REFERENCES routines(id),
    name TEXT NOT NULL,
    local_date TEXT NOT NULL,
    started_at INTEGER NOT NULL,
    ended_at INTEGER,
    notes TEXT,
    ${SYNC}
  );

  CREATE TABLE workout_exercises (
    id TEXT PRIMARY KEY,
    workout_id TEXT NOT NULL REFERENCES workouts(id),
    exercise_id TEXT NOT NULL REFERENCES exercises(id),
    position INTEGER NOT NULL,
    rest_seconds INTEGER,
    notes TEXT,
    ${SYNC}
  );

  CREATE TABLE workout_sets (
    id TEXT PRIMARY KEY,
    workout_exercise_id TEXT NOT NULL REFERENCES workout_exercises(id),
    position INTEGER NOT NULL,
    set_type TEXT NOT NULL DEFAULT 'working' CHECK (set_type IN ('warmup','working','drop')),
    weight_kg REAL,
    reps INTEGER,
    duration_s INTEGER,
    rpe REAL,
    completed_at INTEGER,
    ${SYNC}
  );

  CREATE TABLE body_weights (
    id TEXT PRIMARY KEY,
    local_date TEXT NOT NULL,
    weight_kg REAL NOT NULL,
    ${SYNC}
  );

  -- Local only: a copy of every change that a newer one replaced (restore, later sync).
  CREATE TABLE sync_conflicts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    table_name TEXT NOT NULL,
    row_id TEXT NOT NULL,
    lost_row TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE INDEX idx_routine_exercises_routine ON routine_exercises(routine_id, position);
  CREATE INDEX idx_workouts_date ON workouts(local_date);
  CREATE INDEX idx_workout_exercises_workout ON workout_exercises(workout_id, position);
  CREATE INDEX idx_workout_exercises_exercise ON workout_exercises(exercise_id);
  CREATE INDEX idx_workout_sets_parent ON workout_sets(workout_exercise_id, position);
  `,
];

export const SCHEMA_VERSION = MIGRATIONS.length;

export function schemaVersionOf(db: Db): number {
  return db.get<{ user_version: number }>('PRAGMA user_version')!.user_version;
}

/** Brings the database to the newest version. Safe to call at every start. */
export function migrate(db: Db, migrations: string[] = MIGRATIONS): void {
  const current = schemaVersionOf(db);
  if (current > migrations.length) {
    throw new Error(`Database is version ${current}, but this app only knows ${migrations.length}. Install the newer app.`);
  }
  for (let v = current; v < migrations.length; v++) {
    db.transaction(() => {
      db.exec(migrations[v]);
      db.exec(`PRAGMA user_version = ${v + 1}`);
    });
  }
}
