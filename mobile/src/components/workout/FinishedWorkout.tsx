import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, Keyboard, Pressable, StyleSheet, View } from 'react-native';
import { write } from '@/appDb';
import { ActionSheet, AppText, Button, EmptyState, Screen } from '@/components/ui';
import { ChangeDate } from '@/components/workout/ChangeDate';
import { FinishedExercise } from '@/components/workout/FinishedExercise';
import { TypedTextProvider, type TypedTexts } from '@/components/workout/TypedText';
import { WorkoutField } from '@/components/workout/WorkoutField';
import { WorkoutList } from '@/components/workout/WorkoutList';
import { saveRow } from '@/db/rows';
import { formatDay } from '@/format/date';
import { formatDuration, localDateOf } from '@/format/format';
import { useUnit } from '@/hooks/useUnit';
import { repeatWorkout, routineFromWorkout } from '@/repo/routineRepo';
import type { Workout } from '@/repo/workoutRepo';
import { space, useTheme } from '@/theme';
import { closeSetUndo, deleteWithUndo } from '@/undo';

const hasMessage = (e: unknown, message: string) => e instanceof Error && e.message === message;

/** An old workout: first only for reading, after "Edit" with the cards of the open workout. */
export function FinishedWorkout({ workout: stored }: { workout: Workout }) {
  const { id } = stored;
  const router = useRouter();
  const theme = useTheme();
  const unit = useUnit();
  const [editing, setEditing] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [dating, setDating] = useState(false);
  const [typed] = useState<TypedTexts>(() => new Set());
  // As in OpenWorkout: set just before the screen goes away, so that it keeps its content.
  const leaving = useRef<Workout | null>(null);
  const workout = leaving.current ?? stored;
  const { exercises, notes } = workout;
  const endedAt = workout.endedAt ?? workout.startedAt;

  const saveTyped = () => {
    typed.forEach((save) => save());
    Keyboard.dismiss();
  };
  const toggleEditing = () => {
    if (leaving.current) return;
    saveTyped();
    setEditing(!editing);
  };
  const openMenu = () => {
    if (leaving.current) return;
    saveTyped();
    setMenuOpen(true);
  };

  const repeat = () => {
    if (leaving.current) return;
    leaving.current = workout;
    let newId: string;
    try {
      newId = write((env) => repeatWorkout(env, id, localDateOf(Date.now())));
    } catch (e) {
      leaving.current = null;
      if (!hasMessage(e, 'WORKOUT_ACTIVE')) throw e;
      Alert.alert('Another workout is open. Finish it first.');
      return;
    }
    // Instead of this screen, so that Back goes to where the old workout was opened.
    router.replace({ pathname: '/workout/[id]', params: { id: newId } });
  };
  const changeDate = () => {
    // A tick that came back later would still have the old date, and the bar would cover "Save date".
    closeSetUndo();
    setDating(true);
  };
  const saveRoutine = () => {
    try {
      write((env) => routineFromWorkout(env, id));
    } catch (e) {
      if (hasMessage(e, 'NO_EXERCISES')) Alert.alert('Routine not saved', 'This workout has no exercises.');
      else Alert.alert('Routine not saved', 'Something went wrong. Try again.');
      return;
    }
    Alert.alert('Routine saved', `You can start "${workout.name}" from the first tab.`);
  };
  const remove = () => {
    if (leaving.current) return;
    leaving.current = workout;
    try {
      deleteWithUndo(id);
    } catch (e) {
      leaving.current = null;
      throw e;
    }
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/' });
  };
  const askRemove = () => Alert.alert(
    'Delete workout?', 'This workout and all its sets will be removed.',
    [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: remove }],
    { cancelable: true },
  );

  const saveName = (text: string) => write((env) => saveRow(env, 'workouts', { id, name: text.trim() || 'Workout' }));
  const saveNotes = (text: string) => write((env) => saveRow(env, 'workouts', { id, notes: text.trim() || null }));
  const addExercise = () => {
    saveTyped();
    // navigate, not push: a double tap opens the list once.
    router.navigate({ pathname: '/workout/add-exercise', params: { workoutId: id } });
  };

  const facts = (
    <View style={styles.facts}>
      <AppText>{formatDay(workout.localDate)}</AppText>
      <AppText dim>{`Duration ${formatDuration((endedAt - workout.startedAt) / 1000)}`}</AppText>
    </View>
  );
  const unticked = exercises.flatMap((e) => e.sets).filter((s) => s.completedAt === null).length;
  const noExercises = <EmptyState title="No exercises" text="This workout has no sets." />;

  return (
    <Screen
      scroll={!editing}
      footer={dating
        ? <ChangeDate workoutId={id} localDate={workout.localDate} onClose={() => { Keyboard.dismiss(); setDating(false); }} />
        : undefined}
    >
      <Stack.Screen
        options={{
          headerRight: () => (
            <View style={styles.buttons}>
              <Pressable
                onPress={toggleEditing}
                testID="workout-edit"
                accessibilityRole="button"
                accessibilityLabel={editing ? 'Done' : 'Edit'}
                style={({ pressed }) => [styles.button, pressed && styles.pressed]}
              >
                <AppText style={[styles.buttonText, { color: theme.accent }]}>{editing ? 'Done' : 'Edit'}</AppText>
              </Pressable>
              <Pressable
                onPress={openMenu}
                testID="workout-menu"
                accessibilityRole="button"
                accessibilityLabel="Workout menu"
                style={({ pressed }) => [styles.button, pressed && styles.pressed]}
              >
                <Ionicons name="ellipsis-horizontal" size={22} color={theme.accent} />
              </Pressable>
            </View>
          ),
        }}
      />
      {editing ? (
        <TypedTextProvider value={typed}>
          <WorkoutList
            workout={workout}
            endedAt={endedAt}
            header={(
              <View style={styles.header}>
                <WorkoutField label="Workout name" saved={workout.name} onSave={saveName} />
                {facts}
                <WorkoutField label="Notes" saved={notes ?? ''} onSave={saveNotes} multiline />
              </View>
            )}
            empty={noExercises}
            footer={<Button kind="plain" label="Add exercise" onPress={addExercise} />}
          />
        </TypedTextProvider>
      ) : (
        <>
          <AppText variant="title">{workout.name}</AppText>
          {facts}
          {notes ? <AppText>{notes}</AppText> : null}
          {unticked > 0 ? (
            <AppText variant="small" dim>
              {unticked === 1 ? "1 set is not ticked. It doesn't count." : `${unticked} sets are not ticked. They don't count.`}
            </AppText>
          ) : null}
          {exercises.length === 0 ? noExercises : null}
          {exercises.map((exercise) => <FinishedExercise key={exercise.id} exercise={exercise} unit={unit} />)}
        </>
      )}
      <ActionSheet
        visible={menuOpen}
        title={workout.name}
        onClose={() => setMenuOpen(false)}
        actions={[
          { label: 'Repeat', onPress: repeat },
          { label: 'Save as routine', onPress: saveRoutine },
          { label: 'Change date', onPress: changeDate },
          { label: 'Delete workout', onPress: askRemove, danger: true },
        ]}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: space.m },
  facts: { gap: space.xs },
  buttons: { flexDirection: 'row', alignItems: 'center' },
  button: { minHeight: 48, minWidth: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s },
  buttonText: { fontWeight: '600' },
  pressed: { opacity: 0.7 },
});
