import { StyleSheet, View } from 'react-native';
import { AppText, Card } from '@/components/ui';
import { setLabels } from '@/components/workout/ExerciseCard';
import { describe } from '@/components/workout/WorkoutBestSets';
import type { Unit } from '@/format/format';
import type { WorkoutExercise } from '@/repo/workoutRepo';
import { space } from '@/theme';

/** One exercise of an old workout, only for reading. */
export function FinishedExercise({ exercise, unit }: { exercise: WorkoutExercise; unit: Unit }) {
  const { name, notes, sets, tracking } = exercise;
  const labels = setLabels(sets);
  return (
    <Card>
      <AppText variant="heading">{name}</AppText>
      {notes ? <AppText dim>{notes}</AppText> : null}
      {sets.length === 0 ? <AppText dim>No sets</AppText> : null}
      {sets.map((set, i) => {
        const open = set.completedAt === null;
        const empty = tracking === 'duration' ? !set.durationS : !set.reps;
        return (
          <View key={set.id} style={styles.row}>
            <AppText dim style={styles.label}>{labels[i]}</AppText>
            <AppText dim={open} style={styles.values}>{empty ? '–' : describe(set, tracking, unit)}</AppText>
            {set.rpe === null ? null : <AppText variant="small" dim>{`@${set.rpe}`}</AppText>}
            {open ? <AppText variant="small" dim>Not ticked</AppText> : null}
          </View>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 32 },
  label: { minWidth: 24, textAlign: 'center' },
  values: { flex: 1, fontVariant: ['tabular-nums'] },
});
