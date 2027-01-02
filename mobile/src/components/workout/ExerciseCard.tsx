import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View, type HostInstance } from 'react-native';
import Animated, { FadeIn, LayoutAnimationConfig } from 'react-native-reanimated';
import { useDbQuery, write } from '@/appDb';
import { ActionSheet, AppText, Button, Card } from '@/components/ui';
import { ExerciseNote } from '@/components/workout/ExerciseNote';
import { SetColumns } from '@/components/workout/SetColumns';
import { isCounted, recordSetIds } from '@/components/workout/records';
import { SetRow, type SetRowHandle } from '@/components/workout/SetRow';
import { TargetStrip, type RepRange } from '@/components/workout/TargetStrip';
import { useEarlier } from '@/components/workout/useEarlier';
import { useSetFocus } from '@/components/workout/useSetFocus';
import { deleteRow } from '@/db/rows';
import { useUnit } from '@/hooks/useUnit';
import { APPEAR_MS, GLIDE_LAYOUT } from '@/motion';
import { previousSets } from '@/repo/statsRepo';
import {
  addSet, moveExercise, pairWithLastTime, setLabels, updateSet, type WorkoutExercise, type WorkoutSet,
} from '@/repo/workoutRepo';
import { space, useTheme } from '@/theme';
import { removeSetWithUndo } from '@/undo';

type Props = {
  exercise: WorkoutExercise;
  workoutId: string;
  startedAt: number;
  /** Place in the list, from 1. */
  index: number;
  /** The end of an old workout that is being corrected. Left out while the workout is open. */
  endedAt?: number;
  /** The reps to aim for. */
  range: RepRange;
  stepKg: number;
  /** See useEarlier. */
  visit: number;
};

const rangeText = ({ min, max }: RepRange) => (min === max ? `${max} ${max === 1 ? 'rep' : 'reps'}` : `${min}-${max} reps`);

/** A new row can be used from its first frame. No `exiting`: what is gone is gone, and the gap closes. */
const APPEAR = FadeIn.duration(APPEAR_MS);

export function ExerciseCard({ exercise, workoutId, startedAt, index, endedAt, range, stepKg, visit }: Props) {
  const theme = useTheme();
  const router = useRouter();
  const unit = useUnit();
  const [menuOpen, setMenuOpen] = useState(false);
  const [noteAsked, setNoteAsked] = useState(0);
  const rows = useRef(new Map<string, SetRowHandle>());
  const lastTime = useDbQuery((db) => previousSets(db, exercise.exerciseId, workoutId), [exercise.exerciseId, workoutId]);
  const { id, exerciseId, name, sets, tracking } = exercise;
  const open = endedAt === undefined;
  const earlier = useEarlier({ exerciseId, tracking, workoutId, startedAt, open, visit });
  const labels = setLabels(sets);
  const previous = pairWithLastTime(sets, lastTime);
  const addButton = useRef<HostInstance>(null);
  const focusAfter = useSetFocus(sets.map((set) => set.id), rows.current, () => addButton.current);
  const showRpe = sets.some((set) => set.rpe !== null);

  // Every write makes new objects for all sets. The records only change with these numbers.
  const counted = sets.filter(isCounted).map((s) => `${s.id} ${s.weightKg} ${s.reps}`).join();
  const records = useMemo(() => recordSetIds(earlier.records, sets, workoutId, tracking), [earlier, counted, workoutId, tracking]);
  const wouldBeRecord = (changed: WorkoutSet) =>
    recordSetIds(earlier.records, sets.map((s) => (s.id === changed.id ? changed : s)), workoutId, tracking).has(changed.id);

  const fillTarget = (setIds: string[], values: { weightKg: number; reps: number }) => {
    write((env) => {
      for (const set of sets) {
        if (setIds.includes(set.id)) updateSet(env, set.id, values);
        // What is being typed in another set is kept.
        else rows.current.get(set.id)?.saveInto(env);
      }
    });
    setIds.forEach((setId) => rows.current.get(setId)?.clear());
  };
  const add = () => write((env) => {
    // The new set copies the last one, also what is still being typed there.
    const last = sets.at(-1);
    if (last) rows.current.get(last.id)?.saveInto(env);
    addSet(env, id);
  });
  const removeRow = (place: number) => {
    // What is typed here and in the other sets is saved first.
    const removed = removeSetWithUndo(sets[place].id, open, (env) => rows.current.forEach((row) => row.saveInto(env)));
    if (removed) focusAfter(place);
  };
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
    <Card layout={GLIDE_LAYOUT}>
      <View style={styles.header}>
        <View style={styles.name}>
          <AppText variant="heading">{name}</AppText>
          {open && tracking === 'weight_reps' ? (
            <Text testID={`e${index}-range`} style={[styles.range, { color: theme.textDim }]}>{rangeText(range)}</Text>
          ) : null}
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
      {open && tracking === 'weight_reps' ? (
        <TargetStrip
          sets={sets}
          workoutId={workoutId}
          last={earlier.lastWorking}
          range={range}
          stepKg={stepKg}
          unit={unit}
          onUse={fillTarget}
          testID={`e${index}-target`}
        />
      ) : null}
      {sets.length > 0 ? <SetColumns tracking={tracking} unit={unit} showRpe={showRpe} /> : null}
      {/* Nothing fades in when the card itself appears. */}
      <LayoutAnimationConfig skipEntering>
        {sets.map((set, i) => (
          <Animated.View key={set.id} entering={APPEAR} layout={GLIDE_LAYOUT}>
            <SetRow
              ref={(row) => {
                if (row) rows.current.set(set.id, row);
                else rows.current.delete(set.id);
              }}
              set={set}
              label={labels[i]}
              tracking={tracking}
              previous={previous[i]}
              unit={unit}
              onRemove={() => removeRow(i)}
              completedAt={endedAt}
              showRpe={showRpe}
              record={records.has(set.id)}
              wouldBeRecord={open ? wouldBeRecord : undefined}
              testID={`e${index}-s${i + 1}`}
            />
          </Animated.View>
        ))}
      </LayoutAnimationConfig>
      <Animated.View layout={GLIDE_LAYOUT}>
        <View style={styles.add}>
          <Button ref={addButton} label="Add set" kind="plain" onPress={add} testID={`e${index}-add-set`} />
        </View>
      </Animated.View>
      <ActionSheet
        visible={menuOpen}
        title={name}
        onClose={() => setMenuOpen(false)}
        actions={[
          { label: 'Move up', onPress: () => move(-1) },
          { label: 'Move down', onPress: () => move(1) },
          { label: 'Note', onPress: () => setNoteAsked((n) => n + 1) },
          { label: 'Exercise history', onPress: () => router.push({ pathname: '/exercise/[id]', params: { id: exerciseId } }) },
          { label: 'Remove', onPress: askRemove, danger: true },
        ]}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  name: { flex: 1 },
  range: { fontSize: 13 },
  menu: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', marginRight: -space.s },
  pressed: { opacity: 0.5 },
  add: { marginTop: space.s },
});
