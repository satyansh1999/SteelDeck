import { useKeepAwake } from 'expo-keep-awake';
import { Stack, useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Alert, Keyboard, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useDbQuery, write } from '@/appDb';
import { Elapsed } from '@/components/Elapsed';
import { AppText, Button, EmptyState, Screen } from '@/components/ui';
import { RestBar } from '@/components/workout/RestBar';
import { WorkoutField, type WorkoutFieldHandle } from '@/components/workout/WorkoutField';
import { WorkoutList } from '@/components/workout/WorkoutList';
import { deleteRow, saveRow } from '@/db/rows';
import { formatDuration } from '@/format/format';
import { finishWorkout, getWorkout, type Workout } from '@/repo/workoutRepo';
import { space, useTheme } from '@/theme';
import { useRest } from '@/timer/useRest';

function KeepAwake() {
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });
  return null;
}

export default function WorkoutScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();
  const focused = useIsFocused();
  const resting = useRest((s) => s.rest !== null);
  const stored = useDbQuery((db) => getWorkout(db, id), [id]);
  // Set just before the workout is finished or discarded, so that the screen keeps its content
  // while it goes away. A ref, because a state could be drawn later than the change in the database.
  const leaving = useRef<Workout | null>(null);
  const asking = useRef(false);
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  const name = useRef<WorkoutFieldHandle>(null);
  const workout = leaving.current ?? stored;

  useEffect(() => {
    useRest.getState().load();
    return () => clearTimeout(wait.current);
  }, []);

  if (!workout) {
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
  const open = workout.endedAt === null;

  const stopAsking = () => { asking.current = false; };
  const sayEmpty = () => Alert.alert(
    'Nothing to save yet', 'Tick at least one set, or discard the workout.',
    [{ text: 'OK', onPress: stopAsking }], { cancelable: true, onDismiss: stopAsking },
  );

  const finish = () => {
    if (leaving.current) return;
    leaving.current = workout;
    try {
      write((env) => finishWorkout(env, id));
    } catch (e) {
      leaving.current = null;
      if (e instanceof Error && e.message === 'WORKOUT_EMPTY') { sayEmpty(); return; }
      stopAsking();
      throw e;
    }
    useRest.getState().stop();
    router.replace({ pathname: '/workout/summary', params: { id } });
  };

  const askFinish = () => {
    const sets = workout.exercises.flatMap((e) => e.sets);
    const unticked = sets.filter((s) => s.completedAt === null).length;
    if (unticked === sets.length) { sayEmpty(); return; }
    if (unticked === 0) { finish(); return; }
    Alert.alert(
      'Finish workout?',
      unticked === 1 ? '1 set is not ticked. It will be removed.' : `${unticked} sets are not ticked. They will be removed.`,
      [{ text: 'Keep going', style: 'cancel', onPress: stopAsking }, { text: 'Finish', onPress: finish }],
      { cancelable: true, onDismiss: stopAsking },
    );
  };

  const onFinish = () => {
    if (asking.current || leaving.current) return;
    asking.current = true;
    name.current?.flush();
    if (!TextInput.State.currentlyFocusedInput()) { askFinish(); return; }
    // A button in the header does not take the focus. Fields save on blur, which arrives a moment later.
    Keyboard.dismiss();
    wait.current = setTimeout(askFinish, 150);
  };

  const discard = () => {
    if (leaving.current) return;
    leaving.current = workout;
    try {
      write((env) => deleteRow(env, 'workouts', id));
    } catch (e) {
      leaving.current = null;
      throw e;
    }
    useRest.getState().stop();
    router.dismissTo({ pathname: '/' });
  };
  const onDiscard = () => Alert.alert(
    'Discard workout?', 'This workout and all its sets will be removed.',
    [{ text: 'Cancel', style: 'cancel' }, { text: 'Discard', style: 'destructive', onPress: discard }],
    { cancelable: true },
  );

  const saveName = (text: string) => {
    if (leaving.current) return;
    write((env) => saveRow(env, 'workouts', { id, name: text.trim() || 'Workout' }));
  };

  const header = (
    <View style={styles.header}>
      {open
        ? <WorkoutField ref={name} label="Workout name" saved={workout.name} onSave={saveName} />
        : <AppText variant="title">{workout.name}</AppText>}
      <View style={styles.time}>
        <AppText dim>Time</AppText>
        {workout.endedAt === null
          ? <Elapsed startedAt={workout.startedAt} />
          : <AppText>{formatDuration((workout.endedAt - workout.startedAt) / 1000)}</AppText>}
      </View>
    </View>
  );
  const footer = open ? (
    <View style={styles.footer}>
      <Button
        kind={workout.exercises.length === 0 ? 'primary' : 'plain'}
        label="Add exercise"
        // navigate, not push: a double tap opens the list once.
        onPress={() => router.navigate({ pathname: '/workout/add-exercise', params: { workoutId: id } })}
      />
      <Button kind="danger" label="Discard workout" onPress={onDiscard} />
    </View>
  ) : undefined;

  return (
    <Screen footer={open && resting ? <RestBar /> : undefined}>
      <Stack.Screen
        options={{
          headerRight: open ? () => (
            <Pressable
              onPress={onFinish}
              accessibilityRole="button"
              accessibilityLabel="Finish"
              style={({ pressed }) => [styles.finish, pressed && styles.pressed]}
            >
              <AppText style={[styles.finishText, { color: theme.accent }]}>Finish</AppText>
            </Pressable>
          ) : undefined,
        }}
      />
      {open && focused ? <KeepAwake /> : null}
      <WorkoutList
        workoutId={id}
        exercises={workout.exercises}
        header={header}
        empty={open
          ? <EmptyState title="Add your first exercise" text="Your sets will show up here." />
          : <EmptyState title="No exercises" text="This workout has no sets." />}
        footer={footer}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: space.m },
  time: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  // Room between the two, so that nobody discards by accident.
  footer: { gap: space.xl * 2 },
  finish: { minHeight: 48, minWidth: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s },
  finishText: { fontWeight: '600' },
  pressed: { opacity: 0.7 },
});
