import type { Row } from '../db/db.ts';
import { SCHEMA_VERSION } from '../db/migrations.ts';
import { SYNCED_TABLES, applyIncoming, toRecord, type CloudRecord, type Env, type SyncedTable } from '../db/rows.ts';
import { backupSaved } from './backupStatus.ts';
import { mergeDuplicates } from './duplicates.ts';
import { chosenSettings, restoreSettings } from './settingsBackup.ts';

/** settings: since 2.2. Older versions ignore it, and older files do not have it. */
interface BackupFile { app: 'ironbook'; schemaVersion: number; exportedAt: number; settings?: unknown; records: CloudRecord[] }

/** rows: from the file. merged: duplicates that went. settings: taken over from the file. */
export interface ImportReport { rows: number; merged: number; settings: number }

/** Untouched starter exercises are on every phone, but 2.1 does not have those of 2.2: without them their sets could not come in. */
const WHICH: Partial<Record<SyncedTable, string>> = {
  exercises: 'updated_at > 0 OR id IN (SELECT exercise_id FROM routine_exercises UNION SELECT exercise_id FROM workout_exercises)',
};

function readFile(env: Env): string {
  const file: BackupFile = {
    app: 'ironbook', schemaVersion: SCHEMA_VERSION, exportedAt: env.now(), settings: chosenSettings(env),
    records: SYNCED_TABLES.flatMap((t) =>
      env.db.all<Row>(`SELECT * FROM ${t} WHERE ${WHICH[t] ?? 'updated_at > 0'}`).map((r) => toRecord(t, r, SCHEMA_VERSION))),
  };
  return JSON.stringify(file);
}

/** Everything as the text of a file, without duplicates. Changes nothing on the phone. Do not call it inside a transaction. */
export function exportBackup(env: Env): string {
  const undo = new Error('UNDO');
  let text: string | null = null;
  try {
    // Merged only for the file: a backup must not change what is on the screen.
    env.db.transaction(() => {
      mergeDuplicates(env, { imported: true });
      text = readFile(env);
      throw undo;
    });
  } catch {
    // Always gets here. If the merge itself failed, a file with duplicates is better than none.
  }
  return text ?? readFile(env);
}

/**
 * Merges a backup: newer rows on the phone stay. On a phone without a finished workout the file then is
 * the last backup, because everything is in it. After an error nothing has changed, no setting either.
 */
export function importWithReport(env: Env, text: string): ImportReport {
  let file: BackupFile;
  try { file = JSON.parse(text); } catch { throw new Error('NOT_A_BACKUP'); }
  if (file?.app !== 'ironbook' || !Array.isArray(file.records)) throw new Error('NOT_A_BACKUP');
  if (file.schemaVersion > SCHEMA_VERSION) throw new Error('BACKUP_TOO_NEW');
  return env.db.transaction(() => {
    const empty = !env.db.get('SELECT 1 FROM workouts WHERE ended_at IS NOT NULL AND deleted_at IS NULL LIMIT 1');
    const isStarter = (r: CloudRecord) => r.table_name === 'exercises' && r.updated_at === 0;
    // Only for phones that do not have them. They are nothing of the user, so they are not counted.
    applyIncoming(env, file.records.filter(isStarter));
    const rows = applyIncoming(env, file.records.filter((r) => !isStarter(r)), true);
    const merged = mergeDuplicates(env, { imported: true });
    const settings = restoreSettings(env, file.settings);
    if (empty && file.exportedAt > 0) backupSaved(env.db, Math.min(file.exportedAt, env.now()));
    return { rows, merged, settings };
  });
}

/** Returns how many rows came in. */
export const importBackup = (env: Env, text: string): number => importWithReport(env, text).rows;
