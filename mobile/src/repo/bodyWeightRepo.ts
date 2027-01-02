import type { Db } from '../db/db.ts';
import { saveRow, type Env } from '../db/rows.ts';
import { addDays } from '../analytics/strength.ts';

export interface BodyWeight { id: string; localDate: string; weightKg: number }

/** Oldest first. */
export function listBodyWeights(db: Db): BodyWeight[] {
  return db.all<BodyWeight & Record<string, never>>(`
    SELECT id, local_date AS localDate, weight_kg AS weightKg
    FROM body_weights WHERE deleted_at IS NULL ORDER BY local_date, id`);
}

/** One per day: replaces the value of that day, also a deleted one. The id comes from the day, so that two phones make the same row. */
export function saveBodyWeight(env: Env, localDate: string, weightKg: number): string {
  if (!(weightKg >= 20 && weightKg <= 400)) throw new Error('WEIGHT_INVALID');
  return saveRow(env, 'body_weights', { id: `bw-${localDate}`, local_date: localDate, weight_kg: weightKg, deleted_at: null });
}

/** Per entry: the mean of the entries of the 7 days that end on it. */
export function averages(list: BodyWeight[]): { localDate: string; value: number }[] {
  return list.map(({ localDate }) => {
    const from = addDays(localDate, -6);
    const week = list.filter((b) => b.localDate >= from && b.localDate <= localDate);
    return { localDate, value: week.reduce((sum, b) => sum + b.weightKg, 0) / week.length };
  });
}
