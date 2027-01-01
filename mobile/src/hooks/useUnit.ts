import { useDbQuery } from '@/appDb';
import type { Unit } from '@/format/format';
import { readSettings } from '@/settings';

/** The unit for weights on screen. In the database they are always in kg. */
export function useUnit(): Unit {
  return useDbQuery((db) => readSettings(db).unit);
}
