import { useCallback, useEffect, useRef } from 'react';
import { AccessibilityInfo, type HostInstance } from 'react-native';
import { useScreenReader } from '@/hooks/useScreenReader';

/** For what changes without a text on screen that says it. On iOS it waits until the focused row has been read. */
export const say = (text: string): void => AccessibilityInfo.announceForAccessibilityWithOptions(text, { queue: true });

/** Where a screen reader goes on when the row that it was on has gone to another place. */
export function useFocusNext() {
  const reader = useScreenReader();
  const spots = useRef(new Map<string, HostInstance>());
  const next = useRef<string | null>(null);

  /** As `ref` of whatever can get the focus. */
  const spot = useCallback((key: string, view: HostInstance | null) => {
    if (view) spots.current.set(key, view);
    else spots.current.delete(key);
  }, []);
  const focusNext = useCallback((key: string) => { next.current = key; }, []);

  // After each drawing: only then the row is at its new place.
  useEffect(() => {
    const key = next.current;
    if (key === null) return;
    next.current = null;
    if (!reader) return;
    requestAnimationFrame(() => {
      const view = spots.current.get(key);
      if (view) AccessibilityInfo.sendAccessibilityEvent(view, 'focus');
    });
  });
  return { spot, focusNext };
}
