import Ionicons from '@expo/vector-icons/Ionicons';
import { useKeepAwake } from 'expo-keep-awake';
import { Stack, useIsFocused, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Keyboard, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { write } from '@/appDb';
import { Elapsed } from '@/components/Elapsed';
import { ActionSheet, AppText, Button, EmptyState, Screen } from '@/components/ui';
import { discardText } from '@/components/workout/discardText';
import { WorkoutField, type WorkoutFieldHandle } from '@/components/workout/WorkoutField';
import { WorkoutList } from '@/components/workout/WorkoutList';
import { saveRow } from '@/db/rows';
import { finishWorkout, type Workout } from '@/repo/workoutRepo';
import { space, useTheme } from '@/theme';
import { discardWithUndo } from '@/undo';

function KeepAwake() {
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });
  return null;
}

/** The workout that is going on. It also stays on screen while it goes away after "Finish" or "Discard". */
export function OpenWorkout({ workout: stored }: { workout: Workout }) {
  const { id } = stored;
  const router = useRouter();
  const theme = useTheme();
  const focused = useIsFocused();
  const [menuOpen, setMenuOpen] = useState(false);
  // Set just before the workout is finished or discarded, so that the screen keeps its content
  // while it goes away. A ref, because a state could be drawn later than the change in the database.
  const leaving = useRef<Workout | null>(null);
  const asking = useRef(false);
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  const name = useRef<WorkoutFieldHandle>(null);
  const workout = leaving.current ?? stored;

  useEffect(() => () => clearTimeout(wait.current), []);

  const stopAsking = () => { asking.current = false; };
  const sayEmpty = () => Alert.alert(
    'Nothing to save yet', 'Tick at least one set, or discard the workout.',
    [
      { text: 'Keep going', style: 'cancel', onPress: stopAsking },
      // Asks no second time: this is an answer already, and "Undo" follows.
      { text: 'Discard workout', style: 'destructive', onPress: () => { stopAsking(); discard(); } },
    ],
    { cancelable: true, onDismiss: stopAsking },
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
    // The buttons do not take the focus. Fields save on blur, which arrives a moment later.
    Keyboard.dismiss();
    wait.current = setTimeout(askFinish, 150);
  };

  const discard = () => {
    if (leaving.current) return;
    leaving.current = workout;
    try {
      discardWithUndo(id);
    } catch (e) {
      leaving.current = null;
      throw e;
    }
    router.dismissTo({ pathname: '/' });
  };
  const askDiscard = () => Alert.alert(
    'Discard workout?', discardText(workout),
    [{ text: 'Cancel', style: 'cancel' }, { text: 'Discard', style: 'destructive', onPress: discard }],
    { cancelable: true },
  );

  const openMenu = () => {
    if (asking.current || leaving.current) return;
    // What is typed is saved now, so that "Undo" also brings that back.
    name.current?.flush();
    Keyboard.dismiss();
    setMenuOpen(true);
  };

  const saveName = (text: string) => {
    if (leaving.current) return;
    write((env) => saveRow(env, 'workouts', { id, name: text.trim() || 'Workout' }));
  };

  const header = (
    <View style={styles.header}>
      <WorkoutField ref={name} label="Workout name" saved={workout.name} onSave={saveName} />
      <View style={styles.time}>
        <AppText dim>Time</AppText>
        <Elapsed startedAt={workout.startedAt} />
      </View>
    </View>
  );
  const ticked = workout.exercises.some((e) => e.sets.some((s) => s.completedAt !== null));
  const footer = (
    <View style={styles.footer}>
      <Button
        kind={workout.exercises.length === 0 ? 'primary' : 'plain'}
        label="Add exercise"
        // navigate, not push: a double tap opens the list once.
        onPress={() => router.navigate({ pathname: '/workout/add-exercise', params: { workoutId: id } })}
      />
      {/* Where the last set ends, and highlighted as soon as there is something to save. */}
      <Button kind={ticked ? 'primary' : 'plain'} label="Finish workout" onPress={onFinish} testID="finish-workout" />
    </View>
  );

  return (
    <Screen>
      <Stack.Screen
        options={{
          headerRight: () => (
            <View style={styles.buttons}>
              <Pressable
                onPress={openMenu}
                testID="workout-menu"
                accessibilityRole="button"
                accessibilityLabel="Workout menu"
                style={({ pressed }) => [styles.button, pressed && styles.pressed]}
              >
                <Ionicons name="ellipsis-horizontal" size={22} color={theme.accent} />
              </Pressable>
              <Pressable
                onPress={onFinish}
                accessibilityRole="button"
                accessibilityLabel="Finish"
                style={({ pressed }) => [styles.button, pressed && styles.pressed]}
              >
                <AppText maxFontSizeMultiplier={1.3} style={[styles.finishText, { color: theme.accent }]}>Finish</AppText>
              </Pressable>
            </View>
          ),
        }}
      />
      {focused ? <KeepAwake /> : null}
      <WorkoutList
        workout={workout}
        header={header}
        empty={<EmptyState title="Add your first exercise" text="Your sets will show up here." />}
        footer={footer}
      />
      <ActionSheet
        visible={menuOpen}
        title={workout.name}
        onClose={() => setMenuOpen(false)}
        actions={[{ label: 'Discard workout', onPress: askDiscard, danger: true }]}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: space.m },
  time: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  // Room between the two, so that nobody finishes instead of adding an exercise.
  footer: { gap: space.xl },
  buttons: { flexDirection: 'row', alignItems: 'center' },
  button: { minHeight: 48, minWidth: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s },
  finishText: { fontWeight: '600' },
  pressed: { opacity: 0.7 },
});
