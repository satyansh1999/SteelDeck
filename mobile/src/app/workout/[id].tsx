import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useDbQuery } from '@/appDb';
import { EmptyState, Screen } from '@/components/ui';
import { FinishedWorkout } from '@/components/workout/FinishedWorkout';
import { OpenWorkout } from '@/components/workout/OpenWorkout';
import { getWorkout } from '@/repo/workoutRepo';

export default function WorkoutScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <LoadedWorkout key={id} id={id} />;
}

function LoadedWorkout({ id }: { id: string }) {
  const router = useRouter();
  const stored = useDbQuery((db) => getWorkout(db, id), [id]);
  // The first one decides, and stays. So a workout that was just finished does not turn into the
  // reading view, and a deleted one does not turn into "not found", while the screen goes away.
  const [first, setFirst] = useState(stored);
  if (!first && stored) setFirst(stored);

  const workout = stored ?? first;
  if (!first || !workout) {
    return (
      <Screen>
        <EmptyState
          title="Workout not found"
          text="It may have been deleted."
          action={{ label: 'Go to workouts', onPress: () => router.dismissTo({ pathname: '/' }) }}
        />
      </Screen>
    );
  }
  return first.endedAt === null ? <OpenWorkout workout={workout} /> : <FinishedWorkout workout={workout} />;
}
