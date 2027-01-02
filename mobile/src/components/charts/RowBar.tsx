import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Line, Rect } from 'react-native-svg';
import { percentOf } from '@/components/charts/marks';
import { CHANGE_MS, GLIDE, ROLL_MS } from '@/motion';
import { useTheme } from '@/theme';

interface Range { min: number; max: number }
type Props = {
  value: number;
  /** The value of a bar over the whole width. */
  most: number;
  range?: Range;
  height: number;
  /** Grows from 0 when it is drawn for the first time. */
  rise?: boolean;
};

const BAR = 12;
/** In percent. A very small value is still not nothing. */
const LOWEST = 3;

/** In percent, so that nothing has to be measured. The bands of all rows touch and look like one. */
export function RowBar({ value, most, range, height, rise = false }: Props) {
  const theme = useTheme();
  const at = (v: number) => `${percentOf(v, most)}%`;
  const long = value > 0 ? Math.max(LOWEST, percentOf(value, most)) : 0;
  const [first] = useState(rise ? 0 : long);
  const target = useRef(first);
  const shown = useSharedValue(first);
  useEffect(() => {
    if (target.current === long) return;
    const duration = rise && target.current === 0 ? ROLL_MS : CHANGE_MS;
    target.current = long;
    shown.value = withTiming(long, { duration, easing: GLIDE });
    // `rise` only says how the first one is drawn.
  }, [long, shown]);
  // It is pushed in from the left and not made longer, so the phone only moves it and its end stays round.
  const look = useAnimatedStyle(() => ({ opacity: shown.value > 0 ? 1 : 0, transform: [{ translateX: `${shown.value - 100}%` }] }));
  return (
    <View style={[styles.row, { height }]}>
      {range ? (
        <Svg width="100%" height={height} style={StyleSheet.absoluteFill}>
          <Rect x={at(range.min)} y={0} width={at(range.max - range.min)} height={height} fill={theme.accentSoft} />
          {[range.min, range.max].map((edge) => (
            <Line key={edge} x1={at(edge)} x2={at(edge)} y1={0} y2={height} stroke={theme.outline} strokeWidth={1} />
          ))}
        </Svg>
      ) : null}
      <View style={styles.box}>
        <Animated.View style={[styles.bar, { backgroundColor: theme.accent }, look]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { justifyContent: 'center' },
  box: { height: BAR, borderRadius: BAR / 2, overflow: 'hidden' },
  bar: { flex: 1, borderRadius: BAR / 2 },
});
