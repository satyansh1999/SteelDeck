import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Tap } from '@/components/ui/Tap';
import { cardRadius, space, useTheme } from '@/theme';

type Props = {
  children: ReactNode;
  onPress?: () => void;
};

export function Card({ children, onPress }: Props) {
  const theme = useTheme();
  const colors = { backgroundColor: theme.card, borderColor: theme.border };
  if (!onPress) return <View style={[styles.card, colors]}>{children}</View>;
  return (
    <Tap
      scale={0.98}
      onPress={onPress}
      accessibilityRole="button"
      style={[styles.card, styles.pressable, colors]}
    >
      {children}
    </Tap>
  );
}

const styles = StyleSheet.create({
  card: { padding: space.l, gap: space.xs, borderRadius: cardRadius, borderWidth: 1 },
  pressable: { minHeight: 48, justifyContent: 'center' },
});
