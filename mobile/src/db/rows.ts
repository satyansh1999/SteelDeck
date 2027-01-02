// All writes to synced tables go through saveRow and deleteRow, so that no
// change can miss its timestamp or its dirty flag.
import type { Db, Row, SqlValue } from './db.ts';

/** Parents before children. Sync relies on this order. */
export const SYNCED_TABLES = [
  'exercises', 'routines', 'routine_exercises',
  'workouts', 'workout_exercises', 'workout_sets', 'body_weights',
] as const;
export type SyncedTable = (typeof SYNCED_TABLES)[number];

const CHILDREN: Partial<Record<SyncedTable, { table: SyncedTable; column: string }>> = {
  routines: { table: 'routine_exercises', column: 'routine_id' },
  workouts: { table: 'workout_exercises', column: 'workout_id' },
  workout_exercises: { table: 'workout_sets', column: 'workout_exercise_id' },
};

export interface Env {
  db: Db;
  deviceId: string;
  now: () => number;
  newId: () => string;
}

function writeRow(db: Db, table: SyncedTable, row: Row): void {
  const cols = Object.keys(row);
  const updates = cols.filter((c) => c !== 'id').map((c) => `${c} = excluded.${c}`).join(', ');
  db.run(
    `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})
     ON CONFLICT(id) DO UPDATE SET ${updates}`,
    cols.map((c) => row[c]),
  );
}

/**
 * Creates a row (no id, or an unknown id) or changes the given columns of an
 * existing one. Returns the id.
 */
export function saveRow(env: Env, table: SyncedTable, values: Record<string, SqlValue>): string {
  const id = (values.id as string | undefined) ?? env.newId();
  const old = env.db.get<Row>(`SELECT * FROM ${table} WHERE id = ?`, [id]);
  const now = env.now();
  writeRow(env.db, table, {
    ...(old ?? { created_at: now, deleted_at: null }),
    ...values,
    id,
    // Always later than the version it replaces, even if the clock went back.
    updated_at: old ? Math.max(now, (old.updated_at as number) + 1) : now,
    updated_by: env.deviceId,
    dirty: 1,
  });
  return id;
}

/** Marks a row and everything below it as deleted. Nothing is really removed. */
export function deleteRow(env: Env, table: SyncedTable, id: string): void {
  const child = CHILDREN[table];
  if (child) {
    const kids = env.db.all<{ id: string }>(
      `SELECT id FROM ${child.table} WHERE ${child.column} = ? AND deleted_at IS NULL`, [id]);
    for (const kid of kids) deleteRow(env, child.table, kid.id);
  }
  if (env.db.get(`SELECT id FROM ${table} WHERE id = ?`, [id])) {
    saveRow(env, table, { id, deleted_at: env.now() });
  }
}

/** One row as it leaves the phone: in a backup file now, to a backend later. */
export interface CloudRecord {
  table_name: string;
  id: string;
  updated_at: number;
  updated_by: string;
  schema_version: number;
  data: Row;
}

/** The later change wins; for equal times the higher device id, on every phone alike. */
export function isNewer(a: { updated_at: number; updated_by: string }, b: { updated_at: number; updated_by: string }): boolean {
  return a.updated_at > b.updated_at || (a.updated_at === b.updated_at && a.updated_by > b.updated_by);
}

/**
 * Merges rows from a backup (later also from a backend). Must run inside a transaction.
 * markDirty: true for a backup, so that a later backend also gets the restored rows.
 */
export function applyIncoming(env: Env, records: CloudRecord[], markDirty = false): number {
  let applied = 0;
  for (const table of SYNCED_TABLES) {
    const known = new Set(env.db.all<{ name: string }>(`PRAGMA table_info(${table})`).map((c) => c.name));
    for (const rec of records) {
      if (rec.table_name !== table) continue;
      const local = env.db.get<Row>(`SELECT * FROM ${table} WHERE id = ?`, [rec.id]);
      if (local && !isNewer(rec, local as { updated_at: number; updated_by: string })) continue;
      if (local && local.dirty === 1) {
        env.db.run('INSERT INTO sync_conflicts (table_name, row_id, lost_row, created_at) VALUES (?, ?, ?, ?)',
          [table, rec.id, JSON.stringify(local), env.now()]);
      }
      const row: Row = {};
      for (const [k, v] of Object.entries(rec.data)) if (known.has(k)) row[k] = v;
      writeRow(env.db, table, {
        ...row, id: rec.id, updated_at: rec.updated_at, updated_by: rec.updated_by, dirty: markDirty ? 1 : 0,
      });
      applied++;
    }
  }
  return applied;
}

export function toRecord(table: SyncedTable, row: Row, schemaVersion: number): CloudRecord {
  const { dirty: _dirty, ...data } = row;
  return {
    table_name: table, id: row.id as string, updated_at: row.updated_at as number,
    updated_by: row.updated_by as string, schema_version: schemaVersion, data,
  };
}

/** Rows that no backend has yet. In version 1 that is every row you made. */
export function countPending(env: Env): number {
  return SYNCED_TABLES.reduce((n, t) =>
    n + env.db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM ${t} WHERE dirty = 1`)!.n, 0);
}

export function getSetting(db: Db, key: string): string | null {
  return db.get<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key])?.value ?? null;
}

export function setSetting(db: Db, key: string, value: string): void {
  db.run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [key, value]);
}
