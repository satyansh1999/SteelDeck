import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { useDbQuery, write } from '@/appDb';
import { ActionSheet, AppText, Button, Card } from '@/components/ui';
import { ExerciseNote } from '@/components/workout/ExerciseNote';
import { SetColumns } from '@/components/workout/SetColumns';
import { SetRow, type SetRowHandle } from '@/components/workout/SetRow';
import { deleteRow } from '@/db/rows';
import { useUnit } from '@/hooks/useUnit';
import { previousSets } from '@/repo/statsRepo';
import { addSet, moveExercise, type WorkoutExercise, type WorkoutSet } from '@/repo/workoutRepo';
import { readSettings } from '@/settings';
import { space, useTheme } from '@/theme';
import { restSecondsFor } from '@/timer/restTimer';
import { useRest } from '@/timer/useRest';

type Props = {
  exercise: WorkoutExercise;
  workoutId: string;
  /** Place in the list, from 1. */
  index: number;
  /** The end of an old workout that is being corrected. Left out while the workout is open. */
  endedAt?: number;
};

/** Only working sets are numbered. */
export function setLabels(sets: WorkoutSet[]): string[] {
  let n = 0;
  return sets.map((set) => {
    if (set.setType === 'warmup') return 'W';
    if (set.setType === 'drop') return 'D';
    n += 1;
    return String(n);
  });
}

export function ExerciseCard({ exercise, workoutId, index, endedAt }: Props) {
  const theme = useTheme();
  const router = useRouter();
  const unit = useUnit();
  const [menuOpen, setMenuOpen] = useState(false);
  const [noteAsked, setNoteAsked] = useState(0);
  const lastRow = useRef<SetRowHandle>(null);
  const previous = useDbQuery((db) => previousSets(db, exercise.exerciseId, workoutId), [exercise.exerciseId, workoutId]);
  const defaultRest = useDbQuery((db) => readSettings(db).restDefault);

  const { id, name, sets } = exercise;
  const labels = setLabels(sets);
  const showRpe = sets.some((set) => set.rpe !== null);

  const startRest = () => useRest.getState().start(restSecondsFor(exercise.restSeconds, defaultRest));
  const add = () => write((env) => {
    // The new set copies the last one, also what is still being typed there.
    lastRow.current?.saveInto(env);
    addSet(env, id);
  });
  const move = (direction: -1 | 1) => write((env) => moveExercise(env, id, direction));
  const remove = () => write((env) => deleteRow(env, 'workout_exercises', id));
  const askRemove = () => {
    if (!sets.some((set) => set.completedAt !== null)) {
      remove();
      return;
    }
    const count = sets.length === 1 ? '1 set' : `${sets.length} sets`;
    Alert.alert(`Remove ${name} and its ${count}?`, undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: remove },
    ]);
  };

  return (
    <Card>
      <View style={styles.header}>
        <View style={styles.name}>
          <AppText variant="heading">{name}</AppText>
        </View>
        <Pressable
          onPress={() => setMenuOpen(true)}
          testID={`e${index}-menu`}
          accessibilityRole="button"
          accessibilityLabel="Exercise menu"
          style={({ pressed }) => [styles.menu, pressed && styles.pressed]}
        >
          <Ionicons name="ellipsis-horizontal" size={22} color={theme.textDim} />
        </Pressable>
      </View>
      {exercise.notes || noteAsked > 0 ? (
        <ExerciseNote
          workoutExerciseId={id}
          notes={exercise.notes}
          asked={noteAsked}
          onEmpty={() => setNoteAsked(0)}
          testID={`e${index}-note`}
        />
      ) : null}
      {sets.length > 0 ? <SetColumns tracking={exercise.tracking} unit={unit} showRpe={showRpe} /> : null}
      {sets.map((set, i) => (
        <SetRow
          key={set.id}
          ref={i === sets.length - 1 ? lastRow : undefined}
          set={set}
          label={labels[i]}
          tracking={exercise.tracking}
          previous={previous[i]}
          unit={unit}
          // An old workout starts no rest, and leaves the rest of an open one alone.
          onCompleted={endedAt === undefined ? startRest : undefined}
          completedAt={endedAt}
          showRpe={showRpe}
          testID={`e${index}-s${i + 1}`}
        />
      ))}
      <View style={styles.add}>
        <Button label="Add set" kind="plain" onPress={add} testID={`e${index}-add-set`} />
      </View>
      <ActionSheet
        visible={menuOpen}
        title={name}
        onClose={() => setMenuOpen(false)}
        actions={[
          { label: 'Move up', onPress: () => move(-1) },
          { label: 'Move down', onPress: () => move(1) },
          { label: 'Note', onPress: () => setNoteAsked((n) => n + 1) },
          { label: 'Exercise history', onPress: () => router.push({ pathname: '/exercise/[id]', params: { id: exercise.exerciseId } }) },
          { label: 'Remove', onPress: askRemove, danger: true },
        ]}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  name: { flex: 1 },
  menu: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', marginRight: -space.s },
  pressed: { opacity: 0.5 },
  add: { marginTop: space.s },
});
