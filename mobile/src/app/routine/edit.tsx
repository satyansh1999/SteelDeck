import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useDbQuery } from '@/appDb';
import { RoutineForm } from '@/components/RoutineForm';
import { EmptyState, Screen } from '@/components/ui';
import { getRoutine } from '@/repo/routineRepo';

function close() {
  if (router.canGoBack()) router.back();
  else router.replace({ pathname: '/' });
}

export default function EditRoutineScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const saved = useDbQuery((db) => (id ? getRoutine(db, id) : null), [id]);
  // As it was when the screen opened: after "Delete" the form stays until the screen is gone.
  const [routine] = useState(saved);
  return (
    <>
      <Stack.Screen options={{ title: id ? 'Edit routine' : 'New routine' }} />
      {id && !routine ? (
        <Screen>
          <EmptyState title="Routine not found" text="It may have been deleted." action={{ label: 'Go back', onPress: close }} />
        </Screen>
      ) : (
        <RoutineForm routine={routine} onDone={close} />
      )}
    </>
  );
}
