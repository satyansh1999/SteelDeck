import { StyleSheet, View } from 'react-native';
import type { Shade } from '@/analytics/shade';
import { AppText } from '@/components/ui';
import { space, useTheme } from '@/theme';

/** How much of the accent color lies over the background. Light enough at 1 and 2 for the usual text color in every theme. */
const STRENGTH: Record<Shade, number> = { 0: 0, 1: 0.16, 2: 0.36, 3: 1 };

/** The filled circle behind the number of a day. */
export function ShadeCircle({ shade, size }: { shade: Shade; size: number }) {
  const theme = useTheme();
  if (shade === 0) return null;
  return (
    <View
      style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: theme.accent, opacity: STRENGTH[shade] }]}
    />
  );
}

/** What the three colors of the days mean. */
export function CalendarKey() {
  return (
    <View testID="calendar-key" style={styles.key} accessible accessibilityLabel="Darker days have more sets">
      <AppText variant="small" dim>Fewer sets</AppText>
      {([1, 2, 3] as const).map((shade) => (
        <View key={shade} style={styles.sample}><ShadeCircle shade={shade} size={14} /></View>
      ))}
      <AppText variant="small" dim>More sets</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { position: 'absolute' },
  key: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s },
  sample: { width: 14, height: 14 },
});
