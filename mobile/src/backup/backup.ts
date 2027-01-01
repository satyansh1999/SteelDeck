import type { Row } from '../db/db.ts';
import { SCHEMA_VERSION } from '../db/migrations.ts';
import { SYNCED_TABLES, applyIncoming, toRecord, type CloudRecord, type Env } from '../db/rows.ts';
import { backupSaved } from './backupStatus.ts';

interface BackupFile { app: 'ironbook'; schemaVersion: number; exportedAt: number; records: CloudRecord[] }

export function exportBackup(env: Env): string {
  const file: BackupFile = {
    app: 'ironbook', schemaVersion: SCHEMA_VERSION, exportedAt: env.now(),
    records: SYNCED_TABLES.flatMap((t) => env.db.all<Row>(`SELECT * FROM ${t} WHERE updated_at > 0`).map((r) => toRecord(t, r, SCHEMA_VERSION))),
  };
  return JSON.stringify(file);
}

/**
 * Merges a backup: newer rows on the phone stay. Returns how many rows came in. On a phone without a
 * finished workout the file then is the last backup, because everything is in it.
 */
export function importBackup(env: Env, text: string): number {
  let file: BackupFile;
  try { file = JSON.parse(text); } catch { throw new Error('NOT_A_BACKUP'); }
  if (file?.app !== 'ironbook' || !Array.isArray(file.records)) throw new Error('NOT_A_BACKUP');
  if (file.schemaVersion > SCHEMA_VERSION) throw new Error('BACKUP_TOO_NEW');
  return env.db.transaction(() => {
    const empty = !env.db.get('SELECT 1 FROM workouts WHERE ended_at IS NOT NULL AND deleted_at IS NULL LIMIT 1');
    const count = applyIncoming(env, file.records, true);
    if (empty && file.exportedAt > 0) backupSaved(env.db, Math.min(file.exportedAt, env.now()));
    return count;
  });
}
