import { useDbQuery } from '@/appDb';
import { getSetting } from '@/db/rows';
import type { Unit } from '@/format/format';

/** The unit for weights on screen. In the database they are always in kg. */
export function useUnit(): Unit {
  return useDbQuery((db) => (getSetting(db, 'unit') === 'lb' ? 'lb' : 'kg'));
}
