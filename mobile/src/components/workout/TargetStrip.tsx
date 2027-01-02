import { StyleSheet, Text, View } from 'react-native';
import type { DoneSet } from '@/analytics/strength';
import { targetText } from '@/analytics/target';
import { Button } from '@/components/ui';
import { spoken } from '@/components/workout/spoken';
import { formatWeight, fromKg, type Unit } from '@/format/format';
import type { WorkoutSet } from '@/repo/workoutRepo';
import { radius, space, useTheme } from '@/theme';

export interface RepRange { min: number; max: number }

type Props = {
  sets: WorkoutSet[];
  workoutId: string;
  /** The working sets of last time, in order. */
  last: DoneSet[];
  range: RepRange;
  stepKg: number;
  unit: Unit;
  onUse: (setIds: string[], values: { weightKg: number; reps: number }) => void;
  testID: string;
};

/** What to try today. Gone with the first ticked working set. */
export function TargetStrip({ sets, workoutId, last, range, stepKg, unit, onUse, testID }: Props) {
  const theme = useTheme();
  const working = sets.filter((s) => s.setType === 'working');
  if (working.length === 0 || working.some((s) => s.completedAt !== null)) return null;
  const target = targetText(last, workoutId, range.min, range.max, stepKg, unit);
  if (!target || target.lastTopKg <= 0) return null;

  const { weightKg, reps, lastTopKg, title, detail } = target;
  // A lighter set of last time stays lighter, unless the line itself says "in every set".
  const everySet = title.endsWith('in every set');
  const toFill = working.filter((_, i) => everySet || (last[i] ?? last[last.length - 1]).weightKg === lastTopKg);
  // Compared as shown: 135 lb + 5 lb is not exactly 140 lb in kg.
  const filled = toFill.every((s) => s.reps === reps && s.weightKg !== null && fromKg(s.weightKg, unit) === fromKg(weightKg, unit));

  return (
    <View testID={testID} style={[styles.box, { backgroundColor: theme.accentSoft }]}>
      <View accessible accessibilityLabel={`${spoken(title)}. ${detail}.`} style={styles.lines}>
        <Text testID={`${testID}-title`} style={[styles.title, { color: theme.text }]}>{title}</Text>
        <Text testID={`${testID}-detail`} style={[styles.detail, { color: theme.textDim }]}>{detail}</Text>
      </View>
      {filled ? null : (
        <View style={styles.use}>
          <Button
            kind="plain"
            label="Use"
            accessibilityLabel={`Use ${spoken(`${formatWeight(weightKg, unit)} × ${reps}`)}`}
            onPress={() => onUse(toFill.map((s) => s.id), { weightKg, reps })}
            testID={`${testID}-use`}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row', alignItems: 'center', gap: space.s, borderRadius: radius,
    paddingVertical: space.s, paddingHorizontal: space.m, marginVertical: space.s, minHeight: 64,
  },
  lines: { flex: 1, gap: space.xs },
  title: { fontSize: 16, fontWeight: '600' },
  detail: { fontSize: 13 },
  use: { minWidth: 64 },
});
