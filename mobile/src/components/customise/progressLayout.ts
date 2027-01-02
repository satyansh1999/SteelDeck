// The layout of Progress as it is stored.
import { useMemo } from 'react';
import { LAYOUT_SETTING, parseLayout, writeLayout, type ProgressLayout } from '@/analytics/sections/layout';
import { env, useDbQuery, write } from '@/appDb';
import { getSetting, setSetting } from '@/db/rows';

/** Right at once after every change, also in a screen that is behind another one. The same object until it changes. */
export function useProgressLayout(): ProgressLayout {
  const stored = useDbQuery((db) => getSetting(db, LAYOUT_SETTING));
  return useMemo(() => parseLayout(stored), [stored]);
}

/** Stores what `change` makes of the present layout. Two quick taps both count, because each begins with what is stored. */
export function changeLayout(change: (layout: ProgressLayout) => ProgressLayout): { before: ProgressLayout; after: ProgressLayout } {
  const before = parseLayout(getSetting(env.db, LAYOUT_SETTING));
  const after = change(before);
  if (after !== before) write(({ db }) => setSetting(db, LAYOUT_SETTING, writeLayout(after)));
  return { before, after };
}
