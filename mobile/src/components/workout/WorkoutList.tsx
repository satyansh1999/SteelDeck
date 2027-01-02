import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, type ComponentProps, type ReactElement } from 'react';
import { FlatList, StyleSheet, TextInput, type FlatListProps } from 'react-native';
import Animated from 'react-native-reanimated';
import { useDbQuery } from '@/appDb';
import { ExerciseCard } from '@/components/workout/ExerciseCard';
import type { RepRange } from '@/components/workout/TargetStrip';
import { useVisit } from '@/components/workout/useEarlier';
import { GLIDE_LAYOUT } from '@/motion';
import { getRoutine } from '@/repo/routineRepo';
import type { Workout, WorkoutExercise } from '@/repo/workoutRepo';
import { readSettings } from '@/settings';
import { space } from '@/theme';
import { closeSetUndo } from '@/undo';

interface Props {
  workout: Workout;
  header: ReactElement;
  empty: ReactElement;
  footer?: ReactElement;
  /** Only for an old workout, see ExerciseCard. */
  endedAt?: number;
}

/** The buttons at the end are an item too: then they glide with the cards. The footer of a list would jump over them. */
type Item = WorkoutExercise | 'footer';
type CellProps = ComponentProps<NonNullable<FlatListProps<Item>['CellRendererComponent']>>;

/** The Undo bar and the space above it. */
const UNDO_BAR = 64;

/** Not the `itemLayoutAnimation` of Reanimated: its cells lose onFocusCapture, which keeps a card with the keyboard alive. */
function Cell({ cellKey: _key, index: _index, item: _item, ...rest }: CellProps) {
  return <Animated.View {...rest} layout={GLIDE_LAYOUT} />;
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
  const list = useRef<FlatList<Item>>(null);
  const offset = useRef(0);
  const height = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  // The Undo bar for sets belongs to this page.
  useFocusEffect(useCallback(() => closeSetUndo, []));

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

  const hasExercises = workout.exercises.length > 0;
  const items: Item[] = hasExercises && footer ? [...workout.exercises, 'footer'] : workout.exercises;

  return (
    <FlatList
      ref={list}
      style={styles.list}
      contentContainerStyle={styles.content}
      data={items}
      keyExtractor={(item) => (item === 'footer' ? item : item.id)}
      CellRendererComponent={Cell}
      renderItem={({ item, index }) => (item === 'footer' ? footer ?? null : (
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
      ))}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      ListFooterComponent={hasExercises ? undefined : footer}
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
  // The room at the end is always there, or the page would move with the Undo bar.
  content: { padding: space.l, paddingBottom: space.l + UNDO_BAR, gap: space.l },
});
