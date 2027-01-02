import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/** Draws again when the page or the app comes back, so that "today" is still right the next day. */
export function useNow(): number {
  useIsFocused();
  const [, setReturns] = useState(0);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setReturns((n) => n + 1);
    });
    return () => subscription.remove();
  }, []);
  return Date.now();
}
