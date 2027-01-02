import { useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useDbQuery } from '@/appDb';
import { AppText, Chip, EmptyState, Field } from '@/components/ui';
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
}

export function ExerciseList({ onSelect, includeArchived = false }: Props) {
  const theme = useTheme();
  const [search, setSearch] = useState('');
  const [muscle, setMuscle] = useState<Muscle | undefined>(undefined);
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
      <Field label="Search" value={search} onChangeText={setSearch} placeholder="Name of the exercise" />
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
      <FlatList
        ref={list}
        style={styles.list}
        data={exercises}
        keyExtractor={(exercise) => exercise.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListEmptyComponent={<EmptyState title="No exercise found" text="Try another name or muscle." />}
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
  chips: { flexGrow: 0, flexShrink: 0 },
  chipsContent: { gap: space.m, paddingVertical: 6 },
  list: { flex: 1 },
  row: { minHeight: 56, justifyContent: 'center', paddingVertical: space.s, borderBottomWidth: StyleSheet.hairlineWidth },
});
