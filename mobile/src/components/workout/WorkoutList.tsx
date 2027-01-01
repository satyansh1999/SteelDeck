import { useEffect, useRef, type ReactElement } from 'react';
import { FlatList, StyleSheet, TextInput } from 'react-native';
import { ExerciseCard } from '@/components/workout/ExerciseCard';
import type { WorkoutExercise } from '@/repo/workoutRepo';
import { space } from '@/theme';

interface Props {
  workoutId: string;
  exercises: WorkoutExercise[];
  header: ReactElement;
  empty: ReactElement;
  footer?: ReactElement;
  /** Only for an old workout, see ExerciseCard. */
  endedAt?: number;
}

export function WorkoutList({ workoutId, exercises, header, empty, footer, endedAt }: Props) {
  const list = useRef<FlatList<WorkoutExercise>>(null);
  const offset = useRef(0);
  const height = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  // The keyboard or the rest bar made the list smaller: keep the focused field above them.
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
      data={exercises}
      keyExtractor={(exercise) => exercise.id}
      renderItem={({ item, index }) => <ExerciseCard exercise={item} workoutId={workoutId} index={index + 1} endedAt={endedAt} />}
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
