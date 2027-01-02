import { useIsFocused } from 'expo-router';
import { useMemo, useState } from 'react';
import { env, useDbQuery } from '@/appDb';
import type { Db } from '@/db/db';

/**
 * Like useDbQuery, but a screen in the background waits with reading until it is seen again. The
 * Progress tab stays alive below an open workout, and without this every tick would read all its data.
 */
export function useFocusedQuery<T>(query: (db: Db) => T, deps: readonly unknown[] = []): T {
  const focused = useIsFocused();
  const latest = useDbQuery(() => ({})); // another object after every write
  const [seen, setSeen] = useState(latest);
  if (focused && seen !== latest) setSeen(latest);
  return useMemo(() => query(env.db), [seen, ...deps]);
}
