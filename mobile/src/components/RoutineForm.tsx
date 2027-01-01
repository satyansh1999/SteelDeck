import { useRef, useState } from 'react';
import { Alert, Keyboard, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { write } from '@/appDb';
import { RoutineExerciseCard, type RoutineEntry } from '@/components/RoutineExerciseCard';
import { RoutineExercisePicker } from '@/components/RoutineExercisePicker';
import { AppText, Button, Field, Screen } from '@/components/ui';
import { deleteRow } from '@/db/rows';
import type { Exercise } from '@/repo/exerciseRepo';
import { saveRoutine, type Routine, type RoutineInput } from '@/repo/routineRepo';
import { space, useTheme } from '@/theme';

const MAX_REPS = 999;
const MAX_REST = 3600;

const toText = (value: number | null) => (value === null ? '' : String(value));

/** Empty is null. Not a whole number from min to max: undefined. */
function parseWhole(text: string, min: number, max: number): number | null | undefined {
  const t = text.trim();
  if (!t) return null;
  const value = /^\d+$/.test(t) ? Number(t) : NaN;
  return value >= min && value <= max ? value : undefined;
}

/** What to save for one exercise, or a sentence that says what is wrong. */
function readEntry(entry: RoutineEntry): RoutineInput['exercises'][number] | string {
  const repMin = parseWhole(entry.from, 1, MAX_REPS);
  const repMax = parseWhole(entry.to, 1, MAX_REPS);
  const restSeconds = parseWhole(entry.rest, 0, MAX_REST);
  if (repMin === undefined || repMax === undefined) return `Reps must be whole numbers from 1 to ${MAX_REPS}`;
  if (repMin !== null && repMax !== null && repMin > repMax) return '"From" can\'t be more than "to"';
  if (restSeconds === undefined) return `Rest must be a whole number of seconds, at most ${MAX_REST}`;
  return { exerciseId: entry.exerciseId, targetSets: entry.targetSets, repMin, repMax, restSeconds };
}

interface Props {
  /** null for a new routine */
  routine: Routine | null;
  onDone: () => void;
}

export function RoutineForm({ routine, onDone }: Props) {
  const theme = useTheme();
  const scroll = useRef<ScrollViewInstance>(null);
  const [name, setName] = useState(routine?.name ?? '');
  const [entries, setEntries] = useState<RoutineEntry[]>(() => (routine?.exercises ?? []).map((e, key) => ({
    key, exerciseId: e.exerciseId, name: e.name, targetSets: e.targetSets,
    from: toText(e.repMin), to: toText(e.repMax), rest: toText(e.restSeconds),
  })));
  const nextKey = useRef(entries.length);
  const [picking, setPicking] = useState(false);
  const [nameError, setNameError] = useState<string>();
  const [listError, setListError] = useState<string>();
  const [entryErrors, setEntryErrors] = useState<Record<number, string>>({});
  /** Where each exercise is in the form, to scroll to a mistake. */
  const tops = useRef<Record<number, number>>({});
  // A double tap on "Save" must not make two routines.
  const done = useRef(false);

  const finish = () => {
    done.current = true;
    onDone();
  };

  const save = () => {
    if (done.current) return;
    setNameError(undefined);
    setListError(undefined);
    const exercises: RoutineInput['exercises'] = [];
    const errors: Record<number, string> = {};
    let firstWrong: number | undefined;
    for (const entry of entries) {
      const result = readEntry(entry);
      if (typeof result === 'string') {
        errors[entry.key] = result;
        firstWrong ??= entry.key;
      } else {
        exercises.push(result);
      }
    }
    setEntryErrors(errors);
    if (firstWrong !== undefined) {
      scroll.current?.scrollTo({ y: Math.max(0, (tops.current[firstWrong] ?? 0) - space.l) });
      return;
    }
    try {
      write((env) => saveRoutine(env, { id: routine?.id, name, exercises }));
    } catch (e) {
      const code = e instanceof Error ? e.message : '';
      if (code === 'NAME_REQUIRED') {
        setNameError('Enter a name');
        scroll.current?.scrollTo({ y: 0 });
      } else if (code === 'NO_EXERCISES') {
        setListError('Add at least one exercise');
      } else {
        throw e;
      }
      return;
    }
    finish();
  };

  const askDelete = (id: string) => {
    Alert.alert('Delete routine?', 'Your old workouts stay.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          if (done.current) return;
          write((env) => deleteRow(env, 'routines', id));
          finish();
        },
      },
    ]);
  };

  const add = (exercise: Exercise) => {
    const key = nextKey.current++;
    setEntries((list) => [...list, {
      key, exerciseId: exercise.id, name: exercise.name, targetSets: 3, from: '8', to: '12', rest: '',
    }]);
    setListError(undefined);
    setPicking(false);
  };

  const change = (key: number, patch: Partial<RoutineEntry>) => {
    setEntries((list) => list.map((e) => (e.key === key ? { ...e, ...patch } : e)));
    setEntryErrors(({ [key]: _old, ...others }) => others);
  };

  const move = (key: number, direction: -1 | 1) => {
    setEntries((list) => {
      const i = list.findIndex((e) => e.key === key);
      const j = i + direction;
      if (i < 0 || j < 0 || j >= list.length) return list;
      const next = [...list];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  };

  const footer = (
    <>
      {listError ? (
        <View accessibilityLiveRegion="polite">
          <AppText variant="small" style={{ color: theme.danger }}>{listError}</AppText>
        </View>
      ) : null}
      <Button label="Save" onPress={save} />
    </>
  );

  return (
    <Screen footer={footer}>
      <ScrollView ref={scroll} style={styles.scroll} contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
        <Field
          label="Name"
          value={name}
          onChangeText={(text) => { setName(text); setNameError(undefined); }}
          error={nameError}
        />
        <AppText variant="heading">Exercises</AppText>
        {entries.map((entry, i) => (
          <View key={entry.key} onLayout={(event) => { tops.current[entry.key] = event.nativeEvent.layout.y; }}>
            <RoutineExerciseCard
              entry={entry}
              index={i + 1}
              isLast={i === entries.length - 1}
              error={entryErrors[entry.key]}
              onChange={(patch) => change(entry.key, patch)}
              onMove={(direction) => move(entry.key, direction)}
              onRemove={() => setEntries((list) => list.filter((e) => e.key !== entry.key))}
            />
          </View>
        ))}
        <Button kind="plain" label="Add exercise" onPress={() => { Keyboard.dismiss(); setPicking(true); }} />
        {routine ? (
          <View style={styles.delete}>
            <Button kind="danger" label="Delete routine" onPress={() => askDelete(routine.id)} />
          </View>
        ) : null}
      </ScrollView>
      <RoutineExercisePicker visible={picking} onSelect={add} onClose={() => setPicking(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  // Undoes the padding of Screen, so that the form scrolls up to the edges.
  scroll: { flex: 1, margin: -space.l },
  form: { gap: space.l, padding: space.l },
  delete: { marginTop: space.xl },
});
