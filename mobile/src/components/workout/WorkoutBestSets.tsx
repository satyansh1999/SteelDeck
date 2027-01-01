import { StyleSheet, View } from 'react-native';
import { e1rm } from '@/analytics/strength';
import { AppText, Card } from '@/components/ui';
import type { Tracking } from '@/data/muscles';
import { formatDuration, formatWeight, type Unit } from '@/format/format';
import type { WorkoutExercise, WorkoutSet } from '@/repo/workoutRepo';
import { space } from '@/theme';

/** Ticked sets without warm-ups: only these count in the summary. */
export function countedSets(exercise: WorkoutExercise): WorkoutSet[] {
  return exercise.sets.filter((s) => s.completedAt !== null && s.setType !== 'warmup');
}

/** What makes a set better, the most important number first. */
function score(set: WorkoutSet, tracking: Tracking): number[] {
  const weight = set.weightKg ?? 0;
  const reps = set.reps ?? 0;
  if (tracking === 'duration') return [set.durationS ?? 0];
  if (tracking === 'bodyweight_reps') return [weight, reps];
  // No estimate above 12 reps, so a longer set counts like one of 12.
  return [e1rm(weight, Math.min(reps, 12)) ?? 0, weight, reps];
}

function bestSet(sets: WorkoutSet[], tracking: Tracking): WorkoutSet | null {
  let best: WorkoutSet | null = null;
  for (const set of sets) {
    if (best === null) { best = set; continue; }
    const mine = score(set, tracking);
    const other = score(best, tracking);
    const i = mine.findIndex((value, k) => value !== other[k]);
    if (i >= 0 && mine[i] > other[i]) best = set;
  }
  return best;
}

export function describe(set: WorkoutSet, tracking: Tracking, unit: Unit): string {
  if (tracking === 'duration') return formatDuration(set.durationS ?? 0);
  const weight = set.weightKg ?? 0;
  const reps = set.reps ?? 0;
  if (weight === 0) return reps === 1 ? '1 rep' : `${reps} reps`;
  const plus = tracking === 'bodyweight_reps' && weight > 0 ? '+' : '';
  return `${plus}${formatWeight(weight, unit)} x ${reps}`;
}

export function WorkoutBestSets({ exercises, unit }: { exercises: WorkoutExercise[]; unit: Unit }) {
  return (
    <View style={styles.list}>
      <AppText variant="heading">Exercises</AppText>
      {exercises.map((exercise) => {
        const best = bestSet(countedSets(exercise), exercise.tracking);
        return (
          <Card key={exercise.id}>
            <AppText>{exercise.name}</AppText>
            <AppText variant="small" dim>
              {best ? `Best set ${describe(best, exercise.tracking, unit)}` : 'Only warm-up sets'}
            </AppText>
          </Card>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.s },
});
