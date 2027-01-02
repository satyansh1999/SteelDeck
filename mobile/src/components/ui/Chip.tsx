import { Pressable, StyleSheet } from 'react-native';
import { AppText } from '@/components/ui/AppText';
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
    ? { backgroundColor: theme.accent, borderColor: theme.accent }
    : { backgroundColor: theme.card, borderColor: theme.border };
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      style={({ pressed }) => [styles.chip, colors, pressed && styles.pressed]}
    >
      <AppText style={[styles.label, { color: selected ? theme.onAccent : theme.text }]}>{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // minHeight, so that a large system font is not cut off.
  chip: { minHeight: 36, justifyContent: 'center', paddingHorizontal: space.m, borderRadius: 18, borderWidth: 1 },
  pressed: { opacity: 0.7 },
  label: { fontSize: 14 },
});
