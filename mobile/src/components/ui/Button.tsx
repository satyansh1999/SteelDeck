import type { Ref } from 'react';
import { StyleSheet, type HostInstance } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { Tap } from '@/components/ui/Tap';
import { radius, space, useTheme } from '@/theme';

type Props = {
  label: string;
  onPress: () => void;
  /** At most one primary button on a screen. soft is for the same button in every row of a list. */
  kind?: 'primary' | 'plain' | 'danger' | 'soft';
  disabled?: boolean;
  /** Read out instead of the label, for example "Start Push" on a button "Start". */
  accessibilityLabel?: string;
  testID?: string;
  /** For the focus of a screen reader. */
  ref?: Ref<HostInstance>;
};

export function Button({ label, onPress, kind = 'primary', disabled = false, accessibilityLabel = label, testID, ref }: Props) {
  const theme = useTheme();
  const look = {
    primary: { box: { backgroundColor: theme.accent, borderColor: theme.accent }, text: theme.onAccent },
    plain: { box: { backgroundColor: 'transparent', borderColor: theme.outline }, text: theme.accent },
    danger: { box: { backgroundColor: theme.danger, borderColor: theme.danger }, text: theme.onAccent },
    soft: { box: { backgroundColor: theme.accentSoft, borderColor: theme.accentSoft }, text: theme.text },
  }[kind];
  return (
    <Tap
      ref={ref}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      accessibilityState={{ disabled }}
      style={[styles.button, look.box, disabled && styles.disabled]}
    >
      <AppText style={[styles.label, { color: look.text }]}>{label}</AppText>
    </Tap>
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
  disabled: { opacity: 0.4 },
  label: { fontWeight: '600', textAlign: 'center' },
});
