import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { volume } from '@/analytics/strength';
import { useDbQuery, write } from '@/appDb';
import { AppText, Button, Card, EmptyState, Screen } from '@/components/ui';
import { RecordLine } from '@/components/workout/RecordLine';
import { isCounted } from '@/components/workout/records';
import { WorkoutBestSets } from '@/components/workout/WorkoutBestSets';
import { WorkoutField, type WorkoutFieldHandle } from '@/components/workout/WorkoutField';
import { saveRow } from '@/db/rows';
import { formatDuration } from '@/format/format';
import { formatVolume } from '@/format/volume';
import { useUnit } from '@/hooks/useUnit';
import { routineFromWorkout } from '@/repo/routineRepo';
import { getWorkout } from '@/repo/workoutRepo';
import { space, useTheme } from '@/theme';

function Total({ label, value, testID }: { label: string; value: string; testID: string }) {
  const theme = useTheme();
  return (
    <View style={styles.total}>
      <AppText variant="small" dim>{label}</AppText>
      <Text testID={testID} style={[styles.value, { color: theme.text }]}>{value}</Text>
    </View>
  );
}

export default function SummaryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const unit = useUnit();
  const workout = useDbQuery((db) => getWorkout(db, id), [id]);
  const notes = useRef<WorkoutFieldHandle>(null);
  const saving = useRef(false);
  const [routineSaved, setRoutineSaved] = useState(false);

  // Also removes everything above the tabs.
  const goHome = () => router.dismissTo({ pathname: '/' });

  if (!workout || workout.endedAt === null) {
    return (
      <Screen>
        <EmptyState
          title={workout ? 'Workout still open' : 'Workout not found'}
          text={workout ? 'Finish it to see the summary.' : 'It may have been deleted.'}
          action={{ label: 'Go to workouts', onPress: goHome }}
        />
      </Screen>
    );
  }
  const sets = workout.exercises.flatMap((e) => e.sets.filter(isCounted));
  const volumeKg = volume(sets.map((s) => ({ weightKg: s.weightKg ?? 0, reps: s.reps ?? 0 })));

  const saveRoutine = () => {
    if (saving.current) return;
    saving.current = true;
    try {
      write((env) => routineFromWorkout(env, id));
      setRoutineSaved(true);
    } catch {
      saving.current = false;
      Alert.alert('Routine not saved', 'Something went wrong. Try again.');
    }
  };
  const done = () => {
    notes.current?.flush();
    goHome();
  };

  return (
    <Screen scroll footer={<Button label="Done" onPress={done} />}>
      <AppText variant="title">{workout.name}</AppText>
      <RecordLine workout={workout} unit={unit} />
      <Card>
        <View style={styles.totals}>
          <Total label="Duration" value={formatDuration((workout.endedAt - workout.startedAt) / 1000)} testID="summary-duration" />
          <Total label="Sets" value={String(sets.length)} testID="summary-sets" />
          <Total label="Volume" value={formatVolume(volumeKg, unit)} testID="summary-volume" />
        </View>
      </Card>
      <WorkoutField
        ref={notes}
        label="Notes"
        saved={workout.notes ?? ''}
        onSave={(text) => write((env) => saveRow(env, 'workouts', { id, notes: text.trim() || null }))}
        multiline
        placeholder="How did it go?"
      />
      <WorkoutBestSets exercises={workout.exercises} unit={unit} />
      <View style={styles.routine} accessibilityLiveRegion="polite">
        {routineSaved
          ? <AppText style={styles.saved}>{`Saved as the routine "${workout.name}". You can start it from the first tab.`}</AppText>
          : <Button kind="plain" label="Save as routine" onPress={saveRoutine} />}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  totals: { flexDirection: 'row', flexWrap: 'wrap', gap: space.l },
  total: { flexGrow: 1, gap: space.xs },
  value: { fontSize: 18, fontWeight: '600', fontVariant: ['tabular-nums'] },
  routine: { minHeight: 48, justifyContent: 'center' },
  saved: { textAlign: 'center' },
});
