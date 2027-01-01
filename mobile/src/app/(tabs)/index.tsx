import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { env, useDbQuery, write } from '@/appDb';
import { BackupReminder } from '@/components/settings/BackupReminder';
import { StartActiveCard } from '@/components/StartActiveCard';
import { StartCard } from '@/components/StartCard';
import { AppText, Button, Screen } from '@/components/ui';
import type { Env } from '@/db/rows';
import { localDateOf } from '@/format/format';
import { listWorkouts } from '@/repo/historyRepo';
import { listRoutines, repeatWorkout, startFromRoutine } from '@/repo/routineRepo';
import { activeWorkoutId, getWorkout, startWorkout } from '@/repo/workoutRepo';
import { space } from '@/theme';

/** '2027-01-05' becomes '5 Jan 2027'. */
function formatDay(localDate: string): string {
  const [year, month, day] = localDate.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function WorkoutScreen() {
  const active = useDbQuery((db) => {
    const id = activeWorkoutId(db);
    return id === null ? null : getWorkout(db, id);
  });
  const routines = useDbQuery(listRoutines);
  const lastWorkouts = useDbQuery((db) => listWorkouts(db, { limit: 3 }));

  // True from a tap that leaves this screen until it is back, so that a double tap opens only one.
  const busy = useRef(false);
  useFocusEffect(useCallback(() => { busy.current = false; }, []));

  const openWorkout = (id: string) => {
    busy.current = true;
    router.push({ pathname: '/workout/[id]', params: { id } });
  };

  const openRoutine = (id?: string) => {
    if (busy.current) return;
    busy.current = true;
    router.push({ pathname: '/routine/edit', params: id ? { id } : {} });
  };

  const askAboutOpenWorkout = () => {
    const release = () => { busy.current = false; };
    busy.current = true;
    Alert.alert('A workout is still open.', undefined, [
      { text: 'Cancel', style: 'cancel', onPress: release },
      {
        text: 'Open it',
        onPress: () => {
          const id = activeWorkoutId(env.db);
          if (id) openWorkout(id);
          else release();
        },
      },
    ], { cancelable: true, onDismiss: release });
  };

  const start = (create: (env: Env, localDate: string) => string) => {
    if (busy.current) return;
    let id: string;
    try {
      id = write((e) => create(e, localDateOf(Date.now())));
    } catch (e) {
      if (!(e instanceof Error) || e.message !== 'WORKOUT_ACTIVE') throw e;
      askAboutOpenWorkout();
      return;
    }
    openWorkout(id);
  };

  return (
    <Screen scroll>
      {active ? (
        <StartActiveCard
          key={active.id}
          name={active.name}
          startedAt={active.startedAt}
          onContinue={() => { if (!busy.current) openWorkout(active.id); }}
        />
      ) : (
        <Button
          label="Start empty workout"
          onPress={() => start((e, localDate) => startWorkout(e, { name: '', localDate }))}
        />
      )}

      <View style={styles.section}>
        <AppText variant="heading">Routines</AppText>
        {routines.length === 0 ? (
          <AppText dim>A routine is a list of exercises that you can start with one tap.</AppText>
        ) : null}
        {routines.map((routine) => (
          <StartCard
            key={routine.id}
            name={routine.name}
            text={routine.exercises.map((e) => e.name).join(', ')}
            actions={[
              { label: 'Start', onPress: () => start((e, localDate) => startFromRoutine(e, routine.id, localDate)) },
              { label: 'Edit', onPress: () => openRoutine(routine.id) },
            ]}
          />
        ))}
        <Button kind="plain" label="New routine" onPress={() => openRoutine()} />
      </View>

      <View style={styles.section}>
        <AppText variant="heading">Last workouts</AppText>
        {lastWorkouts.length === 0 ? <AppText dim>Your finished workouts appear here.</AppText> : null}
        {lastWorkouts.map((workout) => (
          <StartCard
            key={workout.id}
            name={workout.name}
            detail={formatDay(workout.localDate)}
            text={workout.exercises.join(', ')}
            actions={[
              { label: 'Repeat', onPress: () => start((e, localDate) => repeatWorkout(e, workout.id, localDate)) },
            ]}
          />
        ))}
      </View>

      {active ? null : (
        <BackupReminder onPress={() => { if (!busy.current) router.navigate({ pathname: '/settings' }); }} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.m, marginTop: space.s },
});
