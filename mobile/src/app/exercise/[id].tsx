import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useDbQuery } from '@/appDb';
import { capitalize } from '@/components/ExerciseList';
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
  return (
    <Screen
      scroll
      footer={<Button label="Edit" onPress={() => router.push({ pathname: '/exercise/edit', params: { id } })} />}
    >
      <View style={styles.content}>
        <AppText variant="title">{exercise.name}</AppText>
        <View>
          <AppText variant="small" dim>Main muscle</AppText>
          <AppText>{capitalize(exercise.primaryMuscle)}</AppText>
        </View>
        {exercise.secondaryMuscles.length > 0 && (
          <View>
            <AppText variant="small" dim>Other muscles</AppText>
            <AppText>{exercise.secondaryMuscles.map(capitalize).join(', ')}</AppText>
          </View>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: space.l },
});
