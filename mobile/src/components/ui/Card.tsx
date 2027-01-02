import type { ComponentProps, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Tap } from '@/components/ui/Tap';
import { cardRadius, space, useTheme } from '@/theme';

type Props = {
  children: ReactNode;
  onPress?: () => void;
  /** Lets the card glide to a new height or place. Only for a card without onPress. */
  layout?: ComponentProps<typeof Animated.View>['layout'];
};

export function Card({ children, onPress, layout }: Props) {
  const theme = useTheme();
  const colors = { backgroundColor: theme.card };
  if (!onPress && layout) return <Animated.View layout={layout} style={[styles.card, colors]}>{children}</Animated.View>;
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
  card: { padding: space.l, gap: space.xs, borderRadius: cardRadius },
  pressable: { minHeight: 48, justifyContent: 'center' },
});
