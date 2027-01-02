import { Alert } from 'react-native';
import { shownE1rm } from '@/analytics/progress';
import { addDays, type SessionPoint } from '@/analytics/strength';
import { BarCard } from '@/components/charts/BarCard';
import { LineCard } from '@/components/charts/LineCard';
import type { Tracking } from '@/data/muscles';
import { shortDay } from '@/format/date';
import { formatDuration, formatWeight, type Unit } from '@/format/format';
import { formatVolume } from '@/format/volume';

/** "31 Dec", or "Dec '26" when the line is longer than a year. */
function withLabels(points: { localDate: string; value: number }[]): { label: string; value: number }[] {
  const first = points[0]?.localDate;
  const last = points.at(-1)?.localDate;
  const long = first !== undefined && last !== undefined && last > addDays(first, 365);
  return points.map(({ localDate, value }) => ({
    label: long ? `${shortDay(localDate).split(' ')[1]} '${localDate.slice(2, 4)}` : shortDay(localDate),
    value,
  }));
}

/** An axis may ask for half a rep. Without a text there, the chart looks for a better step or leaves it blank. */
function repsText(value: number): string {
  if (!Number.isInteger(value)) return '';
  return value === 1 ? '1 rep' : `${value} reps`;
}

const explain = () => Alert.alert(
  'Estimated 1RM',
  'The most you could probably lift once, calculated from your best set with up to 12 reps.',
  [{ text: 'OK' }],
  { cancelable: true },
);

type Props = { points: SessionPoint[]; tracking: Tracking; unit: Unit };

/** The charts of one exercise. `points` are those of the chosen period, oldest first. */
export function ExerciseCharts({ points, tracking, unit }: Props) {
  const line = (read: (p: SessionPoint) => number) => withLabels(points.map((p) => ({ localDate: p.localDate, value: read(p) })));
  if (tracking === 'duration') {
    return <LineCard testID="ex-longest" title="Longest time" points={line((p) => p.bestDurationS)} format={formatDuration} />;
  }
  if (tracking === 'bodyweight_reps') {
    return (
      <>
        <LineCard testID="ex-best-reps" title="Best reps" points={line((p) => p.bestReps)} format={repsText} />
        <BarCard testID="ex-total-reps" title="Total reps" bars={line((p) => p.totalReps)} format={repsText} />
        {points.some((p) => p.topWeightKg !== 0) ? (
          <LineCard
            testID="ex-added"
            title="Added weight"
            points={line((p) => p.topWeightKg)}
            format={(kg) => `${kg > 0 ? '+' : ''}${formatWeight(kg, unit)}`}
          />
        ) : null}
      </>
    );
  }
  const estimates = points.flatMap((p) => (p.bestE1rm === null ? [] : [{ localDate: p.localDate, value: p.bestE1rm }]));
  return (
    <>
      <LineCard
        testID="ex-e1rm"
        title="Estimated 1RM"
        info={{ label: 'About estimated 1RM', onPress: explain, testID: 'ex-info-e1rm' }}
        points={withLabels(estimates)}
        format={(kg) => `${shownE1rm(kg, unit)} ${unit}`}
      />
      <LineCard testID="ex-top" title="Heaviest set" points={line((p) => p.topWeightKg)} format={(kg) => formatWeight(kg, unit)} />
      <BarCard testID="ex-volume" title="Volume" bars={line((p) => p.volumeKg)} format={(kg) => formatVolume(kg, unit)} />
    </>
  );
}
