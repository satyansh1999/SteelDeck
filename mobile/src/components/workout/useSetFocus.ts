import { useEffect, useRef } from 'react';
import { AccessibilityInfo, type HostInstance } from 'react-native';
import type { SetRowHandle } from '@/components/workout/SetRow';
import { claimRestored } from '@/undo';

function focus(target: HostInstance | null | undefined): void {
  if (!target) return;
  // Asked only now, and not with useScreenReader in each card: this is rare, and cards must stay cheap.
  void AccessibilityInfo.isScreenReaderEnabled().then((on) => {
    if (on) requestAnimationFrame(() => AccessibilityInfo.sendAccessibilityEvent(target, 'focus'));
  });
}

/**
 * Where a screen reader goes on after a set has gone or come back. Returns a function that takes the
 * place of the removed set: the row that is there next gets the focus, else the one above, else "Add set".
 */
export function useSetFocus(setIds: string[], rows: Map<string, SetRowHandle>, add: () => HostInstance | null): (place: number) => void {
  const place = useRef<number | null>(null);
  // After every drawing on purpose: the change in the database decides when the rows are new.
  useEffect(() => {
    const restored = claimRestored(setIds);
    const gone = place.current;
    place.current = null;
    if (restored) focus(rows.get(restored)?.number());
    else if (gone !== null) focus(setIds.length === 0 ? add() : rows.get(setIds[Math.min(gone, setIds.length - 1)])?.number());
  });
  return (removed) => { place.current = removed; };
}
