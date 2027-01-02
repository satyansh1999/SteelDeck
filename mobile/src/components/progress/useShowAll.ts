import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, type HostInstance } from 'react-native';
import { useScreenReader } from '@/hooks/useScreenReader';

/** "Show all" of a list. With a screen reader the focus goes on to the first of the new rows, which gets `firstNew`. */
export function useShowAll() {
  const reader = useScreenReader();
  const [all, setAll] = useState(false);
  const firstNew = useRef<HostInstance>(null);
  const moves = useRef(false);
  const showAll = useCallback(() => {
    moves.current = reader;
    setAll(true);
  }, [reader]);
  useEffect(() => {
    if (!all || !moves.current) return;
    moves.current = false;
    const frame = requestAnimationFrame(() => { if (firstNew.current) AccessibilityInfo.sendAccessibilityEvent(firstNew.current, 'focus'); });
    return () => cancelAnimationFrame(frame);
  }, [all]);
  return { all, showAll, firstNew };
}
