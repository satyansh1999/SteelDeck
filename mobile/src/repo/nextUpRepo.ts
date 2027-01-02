import type { LastDone } from '../analytics/nextUp.ts';
import type { Db } from '../db/db.ts';

/** The last finished workout of each routine, by the id of the routine. */
export function routinesLastDone(db: Db): Map<string, LastDone> {
  // With MAX() SQLite takes the other columns from the same row.
  const rows = db.all<LastDone & { id: string }>(`
    SELECT routine_id AS id, local_date AS localDate, MAX(started_at) AS startedAt
    FROM workouts WHERE routine_id IS NOT NULL AND ended_at IS NOT NULL AND deleted_at IS NULL
    GROUP BY routine_id`);
  return new Map(rows.map(({ id, localDate, startedAt }) => [id, { localDate, startedAt }]));
}
