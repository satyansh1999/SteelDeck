import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { radius, space, useTheme } from '@/theme';

type Props = {
  children: ReactNode;
  onPress?: () => void;
};

export function Card({ children, onPress }: Props) {
  const theme = useTheme();
  const colors = { backgroundColor: theme.card, borderColor: theme.border };
  if (!onPress) return <View style={[styles.card, colors]}>{children}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.card, styles.pressable, colors, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { padding: space.l, gap: space.xs, borderRadius: radius, borderWidth: 1 },
  pressable: { minHeight: 48, justifyContent: 'center' },
  pressed: { opacity: 0.7 },
});
