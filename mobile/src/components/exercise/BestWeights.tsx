import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { repMaxTable } from '@/analytics/records';
import type { DoneSet } from '@/analytics/strength';
import { Section } from '@/components/exercise/Section';
import { AppText } from '@/components/ui';
import { spoken } from '@/components/workout/spoken';
import { formatDay } from '@/format/date';
import { formatWeight, type Unit } from '@/format/format';
import { space, useTheme } from '@/theme';

/** The best weight for 1 to 12 reps. `sets` are oldest first. Without any weight: nothing. */
export function BestWeights({ sets, unit }: { sets: DoneSet[]; unit: Unit }) {
  const theme = useTheme();
  const { fontScale } = useWindowDimensions();
  const table = repMaxTable(sets).filter((row) => row.weightKg !== 0);
  if (table.length === 0) return null;
  return (
    <Section title="Best weights" hint="Best weight for at least this many reps">
      {table.map(({ reps, weightKg, localDate }, i) => {
        const repsText = reps === 1 ? '1 rep' : `${reps} reps`;
        const weight = formatWeight(weightKg, unit);
        return (
          <View
            key={reps}
            testID={`ex-best-${reps}`}
            accessible
            accessibilityLabel={`${repsText}, ${spoken(weight)}, ${formatDay(localDate)}`}
            style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border }]}
          >
            <AppText style={styles.reps}>{repsText}</AppText>
            <AppText style={styles.weight}>{weight}</AppText>
            {/* The same width for every day, so that the weights stand in one line. */}
            <AppText variant="small" dim style={[styles.date, { minWidth: 112 * fontScale }]}>{formatDay(localDate)}</AppText>
          </View>
        );
      })}
    </Section>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space.s, minHeight: 36, paddingVertical: space.s },
  reps: { flexGrow: 1 },
  weight: { fontWeight: '600', fontVariant: ['tabular-nums'], textAlign: 'right' },
  date: { textAlign: 'right', marginLeft: 'auto' },
});
