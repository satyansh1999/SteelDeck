import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef } from 'react';
import { useDbQuery, write } from '@/appDb';
import { ExerciseList } from '@/components/ExerciseList';
import { Button, EmptyState, Screen } from '@/components/ui';
import type { Exercise } from '@/repo/exerciseRepo';
import { previousSets } from '@/repo/statsRepo';
import { addExerciseToWorkout, addSet, getWorkout } from '@/repo/workoutRepo';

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
      const id = addExerciseToWorkout(env, workoutId, exercise.id);
      const count = Math.max(1, previousSets(env.db, exercise.id, workoutId).length);
      for (let i = 0; i < count; i++) addSet(env, id);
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
