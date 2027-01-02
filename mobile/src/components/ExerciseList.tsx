import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useDbQuery } from '@/appDb';
import { AppText, Chip, EmptyState, FAB_SPACE, Field, type FabScroll } from '@/components/ui';
import { MUSCLES, type Muscle } from '@/data/muscles';
import { listExercises, matchesSearch, type Exercise } from '@/repo/exerciseRepo';
import { space, useTheme } from '@/theme';

/** 'chest' becomes 'Chest'. */
export function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/** Long enough after a letter that the result is not read into the typing. */
const SAY_AFTER_MS = 800;

interface RowProps { exercise: Exercise; onSelect: (exercise: Exercise) => void }

/** memo: a letter in the search changes which rows are there, not what is in them. */
const ExerciseRow = memo(function ExerciseRow({ exercise, onSelect }: RowProps) {
  const theme = useTheme();
  return (
    <Pressable
      testID={`exercise-${exercise.id}`}
      accessibilityRole="button"
      onPress={() => onSelect(exercise)}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: theme.border },
        pressed && { backgroundColor: theme.card },
      ]}
    >
      <AppText>{exercise.name}</AppText>
      <AppText variant="small" dim>
        {`${capitalize(exercise.primaryMuscle)} · ${capitalize(exercise.equipment)}${exercise.archived ? ' · Archived' : ''}`}
      </AppText>
    </Pressable>
  );
});

interface Props {
  onSelect: (exercise: Exercise) => void;
  includeArchived?: boolean;
  /** Of a floating button above the list. */
  fabScroll?: FabScroll;
  /** Between the search and the list. */
  between?: ReactNode;
}

export function ExerciseList({ onSelect, includeArchived = false, fabScroll, between }: Props) {
  const [search, setSearch] = useState('');
  const [muscle, setMuscle] = useState<Muscle | undefined>(undefined);
  const limited = search.trim() !== '' || muscle !== undefined;
  const list = useRef<FlatList<Exercise>>(null);
  // Read once and not for each letter, so that the rows stay the same objects.
  const all = useDbQuery((db) => listExercises(db, { includeArchived }), [includeArchived]);
  const exercises = useMemo(
    () => all.filter((e) => (muscle === undefined || e.primaryMuscle === muscle) && matchesSearch(e, search)),
    [all, search, muscle],
  );

  // The function of the caller is a new one on every render, which would draw every row again.
  const latest = useRef(onSelect);
  useEffect(() => { latest.current = onSelect; });
  const select = useCallback((exercise: Exercise) => latest.current(exercise), []);

  const count = exercises.length;
  useEffect(() => {
    if (!limited) return;
    const text = count === 0 ? 'No exercise found' : count === 1 ? '1 exercise' : `${count} exercises`;
    // On both systems: no line on the screen says it, so nothing else reads it.
    const timer = setTimeout(() => AccessibilityInfo.announceForAccessibility(text), SAY_AFTER_MS);
    return () => clearTimeout(timer);
  }, [limited, search, muscle, count]);

  // A new filter starts at the top, not in the middle of the new results.
  useEffect(() => {
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }, [search, muscle]);

  return (
    <View style={styles.container}>
      <Field label="Search" hideLabel value={search} onChangeText={setSearch} placeholder="Name, equipment or muscle" clearable testID="exercise-search" />
      <ScrollView
        horizontal
        style={styles.chips}
        contentContainerStyle={styles.chipsContent}
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
      >
        <Chip label="All" selected={muscle === undefined} onPress={() => setMuscle(undefined)} />
        {MUSCLES.map((m) => (
          <Chip key={m} label={capitalize(m)} selected={muscle === m} onPress={() => setMuscle(m)} />
        ))}
      </ScrollView>
      {between}
      <FlatList
        ref={list}
        style={styles.list}
        data={exercises}
        keyExtractor={(exercise) => exercise.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onScroll={fabScroll?.onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[styles.content, fabScroll && styles.free]}
        ListEmptyComponent={limited ? (
          <EmptyState
            testID="empty-exercises"
            icon="search-outline"
            title="No exercise found"
            text="Try another name or muscle."
            action={{ label: 'Show all', kind: 'plain', onPress: () => { setSearch(''); setMuscle(undefined); } }}
          />
        ) : (
          // Only if all of them are archived, in a list that leaves those out.
          <EmptyState icon="list-outline" title="No exercises" text={'Make one with "New exercise".'} />
        )}
        initialNumToRender={12}
        renderItem={({ item }) => <ExerciseRow exercise={item} onSelect={select} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, gap: space.s },
  // Room above and below, so that the larger touch area of the chips is not cut off.
  // They reach to both edges of the screen, over the padding of the page.
  chips: { flexGrow: 0, flexShrink: 0, marginHorizontal: -space.l },
  chipsContent: { gap: space.s, paddingVertical: 6, paddingHorizontal: space.l },
  list: { flex: 1 },
  content: { flexGrow: 1 },
  free: { paddingBottom: FAB_SPACE },
  row: { minHeight: 56, justifyContent: 'center', paddingVertical: space.s, borderBottomWidth: StyleSheet.hairlineWidth },
});
