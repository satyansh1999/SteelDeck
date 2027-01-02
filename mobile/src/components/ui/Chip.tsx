import { StyleSheet } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { Tap } from '@/components/ui/Tap';
import { space, useTheme } from '@/theme';

type Props = {
  label: string;
  selected: boolean;
  onPress: () => void;
  testID?: string;
};

export function Chip({ label, selected, onPress, testID }: Props) {
  const theme = useTheme();
  const colors = selected
    ? { backgroundColor: theme.accentSoft, borderColor: theme.accent }
    : { backgroundColor: 'transparent', borderColor: theme.outline };
  return (
    <Tap
      testID={testID}
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      style={[styles.chip, colors, selected && styles.chosenChip]}
    >
      <AppText style={[styles.label, selected && styles.chosen]}>{label}</AppText>
    </Tap>
  );
}

const styles = StyleSheet.create({
  // minHeight, so that a large system font is not cut off.
  chip: { minHeight: 36, justifyContent: 'center', paddingHorizontal: space.m, borderRadius: 18, borderWidth: 1 },
  // The thicker edge takes its place from the padding, so that the chips beside it do not move.
  chosenChip: { borderWidth: 1.5, paddingHorizontal: space.m - 0.5 },
  label: { fontSize: 14 },
  chosen: { fontWeight: '600' },
});
