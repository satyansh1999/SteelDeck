import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useDbQuery } from '@/appDb';
import { ExerciseForm } from '@/components/ExerciseForm';
import { EmptyState, Screen } from '@/components/ui';
import { getExercise } from '@/repo/exerciseRepo';

function close() {
  if (router.canGoBack()) router.back();
  else router.replace({ pathname: '/' });
}

export default function EditExerciseScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const exercise = useDbQuery((db) => (id ? getExercise(db, id) : null), [id]);
  return (
    <>
      <Stack.Screen options={{ title: id ? 'Edit exercise' : 'New exercise' }} />
      {id && !exercise ? (
        <Screen>
          <EmptyState title="Exercise not found" text="It may have been removed." action={{ label: 'Go back', onPress: close }} />
        </Screen>
      ) : (
        <ExerciseForm key={id ?? 'new'} exercise={exercise} onSaved={close} />
      )}
    </>
  );
}
