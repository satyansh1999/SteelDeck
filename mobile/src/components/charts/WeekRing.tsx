import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTheme } from '@/theme';

type Props = {
  /** Finished workouts of this week. May be more than the goal. */
  count: number;
  goal: number;
  size?: 88 | 40;
  testID?: string;
};

/** One segment per workout of the weekly goal; each workout of this week fills one. */
export function WeekRing({ count, goal, size = 88, testID }: Props) {
  const theme = useTheme();
  const segments = Math.max(1, Math.round(goal));
  const stroke = size === 88 ? 10 : 5;
  const radius = (size - stroke) / 2;
  const middle = size / 2;
  const part = 360 / segments;
  // Many segments get smaller gaps, so that they stay longer than the gaps.
  const gap = Math.min(size === 88 ? 8 : 14, part / 4);
  const color = (index: number) => (index < count ? theme.ember : theme.border);
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${count} of ${segments} ${segments === 1 ? 'workout' : 'workouts'} this week`}
      style={[styles.ring, { width: size, height: size }]}
    >
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        {segments === 1 ? (
          <Circle cx={middle} cy={middle} r={radius} stroke={color(0)} strokeWidth={stroke} fill="none" />
        ) : Array.from({ length: segments }, (_, i) => (
          <Path
            key={i}
            d={arc(middle, radius, i * part + gap / 2, (i + 1) * part - gap / 2)}
            stroke={color(i)}
            strokeWidth={stroke}
            fill="none"
          />
        ))}
      </Svg>
      <Text maxFontSizeMultiplier={1.2} style={[size === 88 ? styles.large : styles.small, { color: theme.text }]}>{count}</Text>
    </View>
  );
}

/** Part of a circle, in degrees clockwise from the top. */
function arc(middle: number, radius: number, from: number, to: number): string {
  const point = (degrees: number) => {
    const angle = ((degrees - 90) * Math.PI) / 180;
    return `${(middle + radius * Math.cos(angle)).toFixed(2)} ${(middle + radius * Math.sin(angle)).toFixed(2)}`;
  };
  return `M ${point(from)} A ${radius} ${radius} 0 ${to - from > 180 ? 1 : 0} 1 ${point(to)}`;
}

const styles = StyleSheet.create({
  ring: { alignItems: 'center', justifyContent: 'center' },
  large: { fontSize: 34, fontWeight: '700', fontVariant: ['tabular-nums'] },
  small: { fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
