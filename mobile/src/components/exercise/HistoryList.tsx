import { StyleSheet, View } from 'react-native';
import { Section } from '@/components/exercise/Section';
import { WorkoutRow } from '@/components/exercise/WorkoutRow';
import { AppText } from '@/components/ui';
import { spoken } from '@/components/workout/spoken';
import type { Tracking } from '@/data/muscles';
import { formatDay } from '@/format/date';
import { formatDuration, fromKg, type Unit } from '@/format/format';
import type { HistoryEntry, HistorySet } from '@/repo/overviewRepo';
import { space } from '@/theme';

/** Without the unit, because many of them stand in one line. */
function shortSet({ weightKg, reps, durationS, setType }: HistorySet, tracking: Tracking, unit: Unit): string {
  const drop = setType === 'drop' ? ' (drop)' : '';
  if (tracking === 'duration') return formatDuration(durationS) + drop;
  if (weightKg === 0) return `${reps} ${reps === 1 ? 'rep' : 'reps'}${drop}`;
  const plus = tracking === 'bodyweight_reps' && weightKg > 0 ? '+' : '';
  return `${plus}${fromKg(weightKg, unit)} × ${reps}${drop}`;
}

type Props = {
  entries: HistoryEntry[];
  /** All workouts with this exercise, also those that are not in the list. */
  total: number;
  tracking: Tracking;
  unit: Unit;
};

export function HistoryList({ entries, total, tracking, unit }: Props) {
  const workouts = total === 1 ? '1 workout' : `${total} workouts`;
  const count = total > entries.length ? `Last ${entries.length} of ${workouts}` : workouts;
  return (
    <Section title="History" side={{ text: count, testID: 'ex-history-count' }}>
      {entries.map(({ workoutId, name, localDate, sets }, i) => {
        const title = `${formatDay(localDate)} · ${name}`;
        const line = sets.map((set) => shortSet(set, tracking, unit)).join(', ');
        return (
          <WorkoutRow
            key={workoutId}
            workoutId={workoutId}
            first={i === 0}
            label={`${title}. ${spoken(line)}`}
            testID={`ex-history-${workoutId}`}
          >
            <View style={styles.lines}>
              <AppText>{title}</AppText>
              <AppText variant="small" dim style={styles.sets}>{line}</AppText>
            </View>
          </WorkoutRow>
        );
      })}
    </Section>
  );
}

const styles = StyleSheet.create({
  lines: { gap: space.xs },
  sets: { fontVariant: ['tabular-nums'] },
});
