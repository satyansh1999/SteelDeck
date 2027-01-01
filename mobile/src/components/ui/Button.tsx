import { Pressable, StyleSheet } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { radius, space, useTheme } from '@/theme';

type Props = {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'plain' | 'danger';
  disabled?: boolean;
  /** Read out instead of the label, for example "Start Push" on a button "Start". */
  accessibilityLabel?: string;
  testID?: string;
};

export function Button({ label, onPress, kind = 'primary', disabled = false, accessibilityLabel = label, testID }: Props) {
  const theme = useTheme();
  const look = {
    primary: { box: { backgroundColor: theme.accent, borderColor: theme.accent }, text: theme.onAccent },
    plain: { box: { backgroundColor: theme.card, borderColor: theme.border }, text: theme.accent },
    danger: { box: { backgroundColor: theme.danger, borderColor: theme.danger }, text: theme.onAccent },
  }[kind];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.button, look.box, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <AppText style={[styles.label, { color: look.text }]}>{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.l,
    paddingVertical: space.s,
    borderRadius: radius,
    borderWidth: 1,
  },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.4 },
  label: { fontWeight: '600', textAlign: 'center' },
});
