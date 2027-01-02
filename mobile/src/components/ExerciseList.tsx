import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useDbQuery } from '@/appDb';
import { AppText, Chip, EmptyState, FAB_SPACE, Field, type FabScroll } from '@/components/ui';
import { MUSCLES, type Muscle } from '@/data/muscles';
import { listExercises, type Exercise } from '@/repo/exerciseRepo';
import { space, useTheme } from '@/theme';

/** 'chest' becomes 'Chest'. */
export function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

interface Props {
  onSelect: (exercise: Exercise) => void;
  includeArchived?: boolean;
  /** Of a floating button above the list. */
  fabScroll?: FabScroll;
  /** Between the search and the list. */
  between?: ReactNode;
}

export function ExerciseList({ onSelect, includeArchived = false, fabScroll, between }: Props) {
  const theme = useTheme();
  const [search, setSearch] = useState('');
  const [muscle, setMuscle] = useState<Muscle | undefined>(undefined);
  const limited = search.trim() !== '' || muscle !== undefined;
  const list = useRef<FlatList<Exercise>>(null);
  const exercises = useDbQuery(
    (db) => listExercises(db, { search, muscle, includeArchived }),
    [search, muscle, includeArchived],
  );

  // A new filter starts at the top, not in the middle of the new results.
  useEffect(() => {
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }, [search, muscle]);

  return (
    <View style={styles.container}>
      <Field label="Search" hideLabel value={search} onChangeText={setSearch} placeholder="Name of the exercise" />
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
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => onSelect(item)}
            style={({ pressed }) => [
              styles.row,
              { borderBottomColor: theme.border },
              pressed && { backgroundColor: theme.card },
            ]}
          >
            <AppText>{item.name}</AppText>
            <AppText variant="small" dim>
              {`${capitalize(item.primaryMuscle)} · ${capitalize(item.equipment)}${item.archived ? ' · Archived' : ''}`}
            </AppText>
          </Pressable>
        )}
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
