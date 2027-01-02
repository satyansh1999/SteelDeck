import { StyleSheet, Text, View } from 'react-native';
import type { Tracking } from '@/data/muscles';
import type { Unit } from '@/format/format';
import { space, useTheme } from '@/theme';

/** Shared by the rows and the line above them, so that they stay in line. Fits 360 dp. */
export const columns = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.xs, marginHorizontal: -space.s, paddingHorizontal: space.xs },
  type: { width: 34 },
  previous: { flexGrow: 1, flexShrink: 1, flexBasis: 56 },
  weight: { flexGrow: 1, flexBasis: 62 },
  reps: { flexGrow: 1, flexBasis: 48 },
  seconds: { flexGrow: 2, flexBasis: 114 },
  rpe: { width: 28 },
  tick: { width: 48 },
});

type Props = { tracking: Tracking; unit: Unit; showRpe: boolean };

export function SetColumns({ tracking, unit, showRpe }: Props) {
  const theme = useTheme();
  const cell = [styles.text, { color: theme.textDim }];
  return (
    <View style={columns.row}>
      <Text maxFontSizeMultiplier={1.2} style={[cell, columns.type]}>Set</Text>
      <Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={[cell, columns.previous]}>Last time</Text>
      {tracking === 'duration' ? (
        <Text maxFontSizeMultiplier={1.2} style={[cell, columns.seconds]}>Seconds</Text>
      ) : (
        <>
          <Text maxFontSizeMultiplier={1.2} style={[cell, columns.weight]}>{unit}</Text>
          <Text maxFontSizeMultiplier={1.2} style={[cell, columns.reps]}>Reps</Text>
        </>
      )}
      {showRpe ? <View style={columns.rpe} /> : null}
      <View style={columns.tick} />
    </View>
  );
}

const styles = StyleSheet.create({
  text: { fontSize: 12, textAlign: 'center' },
});
