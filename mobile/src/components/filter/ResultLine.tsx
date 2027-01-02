import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { resultSpoken, resultText } from '@/analytics/filterTexts';
import type { WorkoutFilter } from '@/analytics/workoutFilter';
import { announce } from '@/announce';
import { formatVolume } from '@/format/volume';
import { useFocusedQuery } from '@/hooks/useFocusedQuery';
import { useUnit } from '@/hooks/useUnit';
import { foundTotals } from '@/repo/historySearch';
import { space, useTheme } from '@/theme';

/** So long nothing may be typed before the result is spoken on an iPhone. */
const QUIET_MS = 800;

/** "12 workouts · 46.5 sets · 8,400 kg": all that is found, not only what is loaded. */
export function ResultLine({ search, filter, shown }: { search: string; filter: WorkoutFilter; shown: boolean }) {
  const theme = useTheme();
  const unit = useUnit();
  const totals = useFocusedQuery((db) => (shown ? foundTotals(db, search, filter) : null), [search, filter, shown]);
  const volume = totals && formatVolume(totals.volumeKg, unit);
  const spoken = totals && volume !== null ? resultSpoken(totals, volume) : null;

  useEffect(() => {
    if (spoken === null) return;
    const timer = setTimeout(() => announce(spoken), QUIET_MS);
    return () => clearTimeout(timer);
  }, [spoken]);

  return (
    // Always there: Android speaks only what changes inside of it.
    <View accessibilityLiveRegion="polite">
      {totals && volume !== null && spoken !== null ? (
        <Text testID="result-line" accessibilityLabel={spoken} style={[styles.text, { color: theme.textDim }]}>{resultText(totals, volume)}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  text: { marginTop: space.xs, fontSize: 13 },
});
