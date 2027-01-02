import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useDbQuery } from '@/appDb';
import { capitalize } from '@/components/ExerciseList';
import { ExerciseProgress } from '@/components/exercise/ExerciseProgress';
import { AppText, Button, EmptyState, Screen } from '@/components/ui';
import { getExercise } from '@/repo/exerciseRepo';
import { space } from '@/theme';

export default function ExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const exercise = useDbQuery((db) => getExercise(db, id), [id]);

  if (!exercise) {
    return (
      <Screen>
        <EmptyState title="Exercise not found" text="It may have been deleted." />
      </Screen>
    );
  }
  const others = exercise.secondaryMuscles;
  const muscles = capitalize(exercise.primaryMuscle) + (others.length > 0 ? ` · also ${others.join(', ')}` : '');
  return (
    <Screen
      scroll
      footer={<Button label="Edit" onPress={() => router.push({ pathname: '/exercise/edit', params: { id } })} />}
    >
      <View style={styles.head}>
        <AppText variant="title">{exercise.name}</AppText>
        <AppText variant="small" dim>{muscles}</AppText>
      </View>
      <ExerciseProgress key={id} exercise={exercise} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { gap: space.xs },
});
