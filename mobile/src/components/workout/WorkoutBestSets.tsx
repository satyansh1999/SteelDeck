import { StyleSheet, Text, View } from 'react-native';
import { bestSet, setText } from '@/analytics/bestSet';
import { AppText, Card } from '@/components/ui';
import { isCounted } from '@/components/workout/records';
import { spoken } from '@/components/workout/spoken';
import type { Unit } from '@/format/format';
import type { WorkoutExercise } from '@/repo/workoutRepo';
import { space, useTheme } from '@/theme';

/** The best set of each exercise. */
export function WorkoutBestSets({ exercises, unit }: { exercises: WorkoutExercise[]; unit: Unit }) {
  const theme = useTheme();
  return (
    <View style={styles.list}>
      <AppText variant="heading">Exercises</AppText>
      {exercises.map(({ id, name, sets, tracking }, i) => {
        const best = bestSet(sets.filter(isCounted), tracking);
        const text = best ? ` · ${setText(best, tracking, unit)}` : '';
        return (
          <Card key={id}>
            <Text testID={`summary-e${i + 1}-best`} accessibilityLabel={spoken(name + text)} style={[styles.best, { color: theme.text }]}>
              <Text style={styles.name}>{name}</Text>
              {text}
            </Text>
            {best ? null : <AppText variant="small" dim>Only warm-up sets</AppText>}
          </Card>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.s },
  best: { fontSize: 16, fontVariant: ['tabular-nums'] },
  name: { fontWeight: '600' },
});
