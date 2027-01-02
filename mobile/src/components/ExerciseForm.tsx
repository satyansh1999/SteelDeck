import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, type LayoutChangeEvent, type ScrollViewInstance } from 'react-native';
import { announce } from '@/announce';
import { write } from '@/appDb';
import { capitalize } from '@/components/ExerciseList';
import { AppText, Button, Chip, Field, Screen } from '@/components/ui';
import { EQUIPMENT, MUSCLES, type Equipment, type Muscle, type Tracking } from '@/data/muscles';
import { saveExercise, setArchived, type Exercise } from '@/repo/exerciseRepo';
import { space, useTheme } from '@/theme';

const TYPES: readonly Tracking[] = ['weight_reps', 'bodyweight_reps', 'duration'];
const TYPE_LABELS: Record<Tracking, string> = {
  weight_reps: 'Weight and reps',
  bodyweight_reps: 'Bodyweight reps',
  duration: 'Time',
};

interface ChipGroupProps<T extends string> {
  title: string;
  prefix: string;
  options: readonly T[];
  isSelected: (option: T) => boolean;
  onPress: (option: T) => void;
  labelOf?: (option: T) => string;
  error?: string;
  onLayout?: (event: LayoutChangeEvent) => void;
}

function ChipGroup<T extends string>({ title, prefix, options, isSelected, onPress, labelOf = capitalize, error, onLayout }: ChipGroupProps<T>) {
  const theme = useTheme();
  return (
    <View style={styles.group} onLayout={onLayout}>
      <AppText variant="heading">{title}</AppText>
      {error ? (
        <View accessibilityLiveRegion="polite">
          <AppText variant="small" style={{ color: theme.danger }}>{error}</AppText>
        </View>
      ) : null}
      <View style={styles.chips}>
        {options.map((option) => (
          <Chip
            key={option}
            testID={`${prefix}-${option}`}
            label={labelOf(option)}
            selected={isSelected(option)}
            onPress={() => onPress(option)}
          />
        ))}
      </View>
    </View>
  );
}

interface ExerciseFormProps {
  /** null for a new exercise */
  exercise: Exercise | null;
  onSaved: () => void;
}

export function ExerciseForm({ exercise, onSaved }: ExerciseFormProps) {
  const theme = useTheme();
  const scroll = useRef<ScrollViewInstance>(null);
  const [name, setName] = useState(exercise?.name ?? '');
  const [primary, setPrimary] = useState<Muscle | undefined>(exercise?.primaryMuscle);
  const [secondary, setSecondary] = useState<Muscle[]>(exercise?.secondaryMuscles ?? []);
  const [equipment, setEquipment] = useState<Equipment | undefined>(exercise?.equipment);
  const [tracking, setTracking] = useState<Tracking>(exercise?.tracking ?? 'weight_reps');
  const [notes, setNotes] = useState(exercise?.notes ?? '');
  // The type of an old exercise, and one that was chosen, no longer follows the equipment.
  const typeChosen = useRef(exercise !== null);
  const [nameError, setNameError] = useState<string>();
  const [muscleError, setMuscleError] = useState<string>();
  const [equipmentError, setEquipmentError] = useState<string>();
  const [typeError, setTypeError] = useState<string>();
  /** Where the two groups are in the form, to scroll to a mistake. */
  const tops = useRef({ muscle: 0, equipment: 0 });

  const scrollTo = (y: number) => scroll.current?.scrollTo({ y: Math.max(0, y - space.l) });
  const showNameError = (message: string) => {
    setNameError(message);
    announce(message);
    scrollTo(0);
  };
  const chooseEquipment = (next: Equipment) => {
    setEquipment(next);
    setEquipmentError(undefined);
    if (!typeChosen.current) setTracking(next === 'bodyweight' ? 'bodyweight_reps' : 'weight_reps');
  };

  const save = () => {
    const noMuscle = primary ? undefined : 'Choose the main muscle';
    const noEquipment = equipment ? undefined : 'Choose the equipment';
    setNameError(undefined);
    setMuscleError(noMuscle);
    setEquipmentError(noEquipment);
    setTypeError(undefined);
    if (!primary || !equipment) {
      if (!name.trim()) {
        showNameError('Enter a name');
      } else {
        announce([noMuscle, noEquipment].filter(Boolean).join('. '));
        scrollTo(noMuscle ? tops.current.muscle : tops.current.equipment);
      }
      return;
    }
    try {
      write((env) => saveExercise(env, {
        id: exercise?.id, name, primaryMuscle: primary, secondaryMuscles: secondary, equipment, tracking,
        notes: notes.trim() || null,
      }));
    } catch (e) {
      const code = e instanceof Error ? e.message : '';
      if (code === 'NAME_REQUIRED') showNameError('Enter a name');
      else if (code === 'NAME_EXISTS') showNameError('There is already an exercise with this name');
      else if (code === 'TRACKING_IN_USE') setTypeError("The type can't change, because you already used this exercise");
      else throw e;
      return;
    }
    onSaved();
  };

  const footer = (
    <>
      {typeError ? (
        <View accessibilityLiveRegion="polite">
          <AppText variant="small" style={{ color: theme.danger }}>{typeError}</AppText>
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
        <ChipGroup
          title="Main muscle"
          prefix="main"
          options={MUSCLES}
          isSelected={(m) => m === primary}
          onPress={(m) => { setPrimary(m); setMuscleError(undefined); setSecondary((list) => list.filter((x) => x !== m)); }}
          error={muscleError}
          onLayout={(event) => { tops.current.muscle = event.nativeEvent.layout.y; }}
        />
        <ChipGroup
          title="Other muscles"
          prefix="other"
          options={MUSCLES.filter((m) => m !== primary)}
          isSelected={(m) => secondary.includes(m)}
          onPress={(m) => setSecondary((list) => (list.includes(m) ? list.filter((x) => x !== m) : [...list, m]))}
        />
        <ChipGroup
          title="Equipment"
          prefix="equipment"
          options={EQUIPMENT}
          isSelected={(e) => e === equipment}
          onPress={chooseEquipment}
          error={equipmentError}
          onLayout={(event) => { tops.current.equipment = event.nativeEvent.layout.y; }}
        />
        <ChipGroup
          title="Type"
          prefix="type"
          options={TYPES}
          labelOf={(t) => TYPE_LABELS[t]}
          isSelected={(t) => t === tracking}
          onPress={(t) => { typeChosen.current = true; setTracking(t); setTypeError(undefined); }}
        />
        <Field label="Notes" value={notes} onChangeText={setNotes} multiline />
        {exercise ? (
          <View style={styles.group}>
            <AppText variant="small" dim>
              {exercise.archived ? 'This exercise is archived.' : 'Old workouts keep an archived exercise.'}
            </AppText>
            <Button
              kind="plain"
              label={exercise.archived ? 'Bring back' : 'Archive'}
              onPress={() => write((env) => setArchived(env, exercise.id, !exercise.archived))}
            />
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  // Undoes the padding of Screen, so that the form scrolls up to the edges.
  scroll: { flex: 1, margin: -space.l },
  form: { gap: space.xl, padding: space.l },
  group: { gap: space.s },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
});
