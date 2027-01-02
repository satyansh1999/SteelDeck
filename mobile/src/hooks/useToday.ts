import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState } from 'react-native';
import { localDateOf } from '@/format/format';

/** The date of today. Read again when the screen gets the focus and when the app comes to the front. */
export function useToday(): string {
  const [today, setToday] = useState(() => localDateOf(Date.now()));
  useFocusEffect(useCallback(() => {
    const check = () => setToday(localDateOf(Date.now()));
    check();
    const state = AppState.addEventListener('change', check);
    return () => state.remove();
  }, []));
  return today;
}
