import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef } from 'react';
import { useDbQuery, write } from '@/appDb';
import { ExerciseList } from '@/components/ExerciseList';
import { Button, EmptyState, Screen } from '@/components/ui';
import type { Exercise } from '@/repo/exerciseRepo';
import { addExerciseToWorkout, addSetsFromLastTime, getWorkout } from '@/repo/workoutRepo';

export default function AddExerciseScreen() {
  const { workoutId } = useLocalSearchParams<{ workoutId: string }>();
  const router = useRouter();
  const found = useDbQuery((db) => Boolean(workoutId) && getWorkout(db, workoutId) !== null, [workoutId]);
  // The list stays on screen while it slides away: a second tap must not add again.
  const added = useRef(false);

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/' });
  };
  const select = (exercise: Exercise) => {
    if (added.current) return;
    write((env) => {
      addSetsFromLastTime(env, addExerciseToWorkout(env, workoutId, exercise.id));
    });
    added.current = true;
    close();
  };

  if (!found) {
    return (
      <Screen>
        <EmptyState title="Workout not found" text="It may have been deleted." action={{ label: 'Go back', onPress: close }} />
      </Screen>
    );
  }
  return (
    // navigate, not push: a double tap opens the form once.
    <Screen footer={<Button kind="plain" label="New exercise" onPress={() => router.navigate({ pathname: '/exercise/edit', params: { fromModal: '1' } })} />}>
      <ExerciseList onSelect={select} />
    </Screen>
  );
}
