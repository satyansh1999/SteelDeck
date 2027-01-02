import { useEffect, useRef, type ReactElement } from 'react';
import { FlatList, StyleSheet, TextInput } from 'react-native';
import { useDbQuery } from '@/appDb';
import { ExerciseCard } from '@/components/workout/ExerciseCard';
import type { RepRange } from '@/components/workout/TargetStrip';
import { useVisit } from '@/components/workout/useEarlier';
import { getRoutine } from '@/repo/routineRepo';
import type { Workout, WorkoutExercise } from '@/repo/workoutRepo';
import { readSettings } from '@/settings';
import { space } from '@/theme';

interface Props {
  workout: Workout;
  header: ReactElement;
  empty: ReactElement;
  footer?: ReactElement;
  /** Only for an old workout, see ExerciseCard. */
  endedAt?: number;
}

const USUAL_RANGE: RepRange = { min: 8, max: 12 };

/** What the targets need: the reps of the routine, and the weight step. Read once for all cards. */
function usePlan(routineId: string | null) {
  return useDbQuery((db) => {
    const ranges = new Map<string, RepRange>();
    for (const { exerciseId, repMin, repMax } of (routineId && getRoutine(db, routineId)?.exercises) || []) {
      if (repMin !== null && repMax !== null && !ranges.has(exerciseId)) ranges.set(exerciseId, { min: repMin, max: repMax });
    }
    return { ranges, stepKg: readSettings(db).stepKg };
  }, [routineId]);
}

export function WorkoutList({ workout, header, empty, footer, endedAt }: Props) {
  const visit = useVisit();
  const { ranges, stepKg } = usePlan(workout.routineId);
  const list = useRef<FlatList<WorkoutExercise>>(null);
  const offset = useRef(0);
  const height = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  // The keyboard made the list smaller: keep the focused field above them.
  const showFocusedField = () => {
    const input = TextInput.State.currentlyFocusedInput();
    const scroll = list.current?.getNativeScrollRef();
    if (!input || !scroll) return;
    scroll.measureInWindow((_x, listY, _width, listHeight) => {
      input.measureInWindow((_inputX, y, _inputWidth, inputHeight) => {
        const hidden = y + inputHeight + space.l - (listY + listHeight);
        if (hidden > 0) list.current?.scrollToOffset({ offset: offset.current + hidden, animated: true });
      });
    });
  };
  const onHeight = (next: number) => {
    const smaller = next < height.current;
    height.current = next;
    clearTimeout(timer.current);
    // A short wait, because the system may already be scrolling to the field.
    if (smaller) timer.current = setTimeout(showFocusedField, 150);
  };

  return (
    <FlatList
      ref={list}
      style={styles.list}
      contentContainerStyle={styles.content}
      data={workout.exercises}
      keyExtractor={(exercise) => exercise.id}
      renderItem={({ item, index }) => (
        <ExerciseCard
          exercise={item}
          workoutId={workout.id}
          startedAt={workout.startedAt}
          index={index + 1}
          endedAt={endedAt}
          range={ranges.get(item.exerciseId) ?? USUAL_RANGE}
          stepKg={stepKg}
          visit={visit}
        />
      )}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      ListFooterComponent={footer}
      keyboardShouldPersistTaps="handled"
      scrollEventThrottle={16}
      onScroll={(event) => { offset.current = event.nativeEvent.contentOffset.y; }}
      onLayout={(event) => onHeight(event.nativeEvent.layout.height)}
    />
  );
}

const styles = StyleSheet.create({
  // Undoes the padding of Screen, so that the list scrolls up to the edges.
  list: { flex: 1, margin: -space.l },
  content: { padding: space.l, gap: space.l },
});
