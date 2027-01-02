import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { addDays, isStalled, sessionPoints } from '@/analytics/strength';
import { BestWeights } from '@/components/exercise/BestWeights';
import { ExerciseCharts } from '@/components/exercise/ExerciseCharts';
import { HistoryList } from '@/components/exercise/HistoryList';
import { RecordList } from '@/components/exercise/RecordList';
import { ChoiceRow } from '@/components/settings/ChoiceRow';
import { EmptyState } from '@/components/ui';
import { useFocusedQuery } from '@/hooks/useFocusedQuery';
import { useToday } from '@/hooks/useToday';
import { useUnit } from '@/hooks/useUnit';
import type { Exercise } from '@/repo/exerciseRepo';
import { exerciseHistory } from '@/repo/overviewRepo';
import { doneSets } from '@/repo/statsRepo';
import { activeWorkoutId } from '@/repo/workoutRepo';
import { space, useTheme } from '@/theme';

const PERIODS = [
  { id: '3m', label: '3 months', spoken: 'Last 3 months', days: 90, none: 'No workouts with this exercise in the last 3 months.' },
  { id: '1y', label: '1 year', spoken: 'Last year', days: 365, none: 'No workouts with this exercise in the last year.' },
  { id: 'all', label: 'All', spoken: 'All time', days: null, none: '' },
] as const;

const SHOWN_WORKOUTS = 20;

/** Everything below the name of an exercise: am I getting stronger? */
export function ExerciseProgress({ exercise }: { exercise: Exercise }) {
  const { id, tracking } = exercise;
  const theme = useTheme();
  const unit = useUnit();
  const today = useToday();
  const [period, setPeriod] = useState<(typeof PERIODS)[number]>(PERIODS[0]);
  // The open workout is not finished, so it is no point yet.
  const sets = useFocusedQuery((db) => {
    const active = activeWorkoutId(db);
    return doneSets(db, id).filter((s) => s.workoutId !== active);
  }, [id]);
  const history = useFocusedQuery((db) => exerciseHistory(db, id, SHOWN_WORKOUTS), [id]);
  const points = useMemo(() => sessionPoints(sets), [sets]);

  if (points.length === 0) {
    return (
      <View testID="ex-empty">
        <EmptyState title="Not done yet" text="Your sets appear here after the first workout with it." />
      </View>
    );
  }
  const from = period.days === null ? '' : addDays(today, -period.days);
  const shown = points.filter((p) => p.localDate >= from);
  return (
    <>
      {tracking === 'weight_reps' && isStalled(points, today) ? (
        <Text testID="ex-stalled" style={[styles.stalled, { color: theme.textDim }]}>
          No new best in 6 weeks. Ideas: other reps, one more set, or a lighter week.
        </Text>
      ) : null}
      <ChoiceRow
        choices={PERIODS.map((p) => ({
          label: p.label, spoken: p.spoken, testID: `ex-period-${p.id}`, selected: p.id === period.id, onPress: () => setPeriod(p),
        }))}
      />
      {shown.length > 0
        ? <ExerciseCharts points={shown} tracking={tracking} unit={unit} />
        : <Text testID="ex-no-period" style={[styles.none, { color: theme.textDim }]}>{period.none}</Text>}
      {tracking === 'weight_reps' ? <BestWeights sets={sets} unit={unit} /> : null}
      <RecordList sets={sets} tracking={tracking} unit={unit} />
      <HistoryList entries={history} total={points.length} tracking={tracking} unit={unit} />
    </>
  );
}

const styles = StyleSheet.create({
  stalled: { fontSize: 16 },
  none: { fontSize: 16, textAlign: 'center', paddingVertical: space.l },
});
