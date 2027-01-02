import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';
import { setText } from '@/analytics/bestSet';
import { shownRecords } from '@/analytics/records';
import type { DoneSet, RecordKind } from '@/analytics/strength';
import { Section } from '@/components/exercise/Section';
import { WorkoutRow } from '@/components/exercise/WorkoutRow';
import { AppText } from '@/components/ui';
import { relevantSets } from '@/components/workout/records';
import { spoken } from '@/components/workout/spoken';
import type { Tracking } from '@/data/muscles';
import { formatDay } from '@/format/date';
import type { Unit } from '@/format/format';
import { space, useTheme } from '@/theme';

const MOST = 20;

function kindName(kind: RecordKind, weightKg: number, tracking: Tracking): string {
  if (kind === 'e1rm') return 'Best estimated 1RM';
  if (kind === 'reps_at_weight') return weightKg === 0 ? 'Most reps' : 'Most reps with this weight';
  if (tracking === 'weight_reps') return 'Heaviest weight';
  // A heaviest weight of 0 was help from a machine before.
  return weightKg > 0 ? 'Most added weight' : 'Least help';
}

/** The newest records. `sets` are oldest first. Nothing without a record. */
export function RecordList({ sets, tracking, unit }: { sets: DoneSet[]; tracking: Tracking; unit: Unit }) {
  const theme = useTheme();
  const records = shownRecords(relevantSets(sets), tracking).reverse().slice(0, MOST);
  if (records.length === 0) return null;
  return (
    <Section title="Records">
      {records.map(({ weightKg, reps, kinds, localDate, workoutId }, i) => {
        const set = setText({ weightKg, reps, durationS: null }, tracking, unit);
        const names = kinds.map((kind) => kindName(kind, weightKg, tracking)).join(', ');
        const day = formatDay(localDate);
        return (
          <WorkoutRow
            key={`${workoutId} ${weightKg} ${reps}`}
            workoutId={workoutId}
            first={i === 0}
            label={`New record, ${day}, ${spoken(set)}, ${names}`}
            testID={`ex-record-${i + 1}`}
          >
            <View style={styles.record}>
              <Ionicons name="trophy" size={20} color={theme.ember} />
              <View style={styles.lines}>
                <AppText style={styles.set}>{set}</AppText>
                <AppText variant="small">{names}</AppText>
                <AppText variant="small" dim>{day}</AppText>
              </View>
            </View>
          </WorkoutRow>
        );
      })}
    </Section>
  );
}

const styles = StyleSheet.create({
  record: { flexDirection: 'row', gap: space.m },
  lines: { flex: 1, gap: space.xs },
  set: { fontWeight: '600', fontVariant: ['tabular-nums'] },
});
