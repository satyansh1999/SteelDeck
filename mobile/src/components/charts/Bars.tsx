import { useEffect, useRef, useState, type RefObject } from 'react';
import Animated, { useAnimatedProps, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { Path, type PathProps } from 'react-native-svg';
import { PLOT_HEIGHT } from '@/components/charts/ChartFrame';
import { barsPath, type BarLook } from '@/components/charts/marks';
import { GROUND, type Point } from '@/components/charts/ReadArea';
import type { Slots } from '@/components/charts/scale';
import { CHANGE_MS, GLIDE, ROLL_MS } from '@/motion';
import { useTheme } from '@/theme';

const AnimatedPath = Animated.createAnimatedComponent(Path);

const MAX_BAR = 32;
const CORNER = 4;
export const PALE = 0.45;
const ASIDE = 0.4;

type Props = {
  points: readonly Point[];
  slots: Slots;
  /** The value at the upper edge of the plot. */
  top: number;
  /** The bar that is read or chosen. */
  at: number | null;
  /** False once: then the bars grow from 0. They set it to true. */
  risen: RefObject<boolean>;
};

/**
 * The bars of a chart over time. They move to new values of the same weeks or months. What moves are the
 * values and not the heights, so each bar is right on the new axis at any moment.
 */
export function Bars({ points, slots, top, at, risen }: Props) {
  const theme = useTheme();
  const values = points.map((p) => p.value ?? 0);
  const [first] = useState(() => (risen.current ? values : values.map(() => 0)));
  const shown = useSharedValue<number[]>(first);
  const drawn = useRef(first);
  const same = values.join(' ');
  useEffect(() => {
    const rising = !risen.current;
    risen.current = true;
    if (drawn.current.join(' ') === same) return;
    drawn.current = values;
    shown.value = withTiming(values, { duration: rising ? ROLL_MS : CHANGE_MS, easing: GLIDE });
    // `same` is `values` as a text: the list is a new one in each render.
  }, [same, shown, risen]);

  const width = Math.min(MAX_BAR, slots.spacing * 0.7);
  const left = (i: number) => slots.first + i * slots.spacing - width / 2;
  const look = (running: boolean): BarLook =>
    // The edge of the running bar lies inside, so that it is as wide as the others.
    ({ width, top, plot: PLOT_HEIGHT, ground: GROUND, inset: running ? 0.5 : 0, corner: CORNER });
  const paint = (running: boolean): PathProps => ({
    fill: theme.accent,
    fillOpacity: running ? PALE : 1,
    stroke: running ? theme.accent : undefined,
    strokeWidth: running ? 1 : 0,
  });

  // Under a finger nothing moves: each bar stands at its value.
  if (at !== null) {
    return points.map(({ key, running = false }, i) => (values[i] > 0 ? (
      <Path key={key} d={barsPath([left(i)], [values[i]], look(running))} {...paint(running)} opacity={at === i ? 1 : ASIDE} />
    ) : null));
  }
  return [false, true].map((running) => {
    const indexes = points.flatMap((p, i) => ((p.running ?? false) === running ? [i] : []));
    return indexes.length === 0 ? null : (
      <Gliding key={String(running)} shown={shown} indexes={indexes} lefts={indexes.map(left)} look={look(running)} paint={paint(running)} />
    );
  });
}

type GlidingProps = { shown: SharedValue<number[]>; indexes: number[]; lefts: number[]; look: BarLook; paint: PathProps };

/** One shape for all its bars, so that a chart moves two things and not 36. It starts where the values are now. */
function Gliding({ shown, indexes, lefts, look, paint }: GlidingProps) {
  const shape = useAnimatedProps(() => ({ d: barsPath(lefts, indexes.map((i) => shown.value[i]), look) }));
  return <AnimatedPath animatedProps={shape} {...paint} />;
}
