import * as Haptics from 'expo-haptics';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, Text, useWindowDimensions, View, type AccessibilityActionEvent } from 'react-native';
import { GestureDetector, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, { FadeIn } from 'react-native-reanimated';
import Svg, { Line } from 'react-native-svg';
import { PLOT_HEIGHT, TOP } from '@/components/charts/ChartFrame';
import { nearestReadable, readable, stepReadable } from '@/components/charts/marks';
import { axisTextWidth, labelIndexes, labelLeft, labelsThatFit, type Axis, type Slots } from '@/components/charts/scale';
import type { Reading } from '@/components/charts/useReading';
import { CHANGE_MS } from '@/motion';
import { space, useTheme } from '@/theme';

/** value: null is a gap that can't be read. running: the week or month with today. */
export interface Point { key: string; label: string; spoken: string; value: number | null; running?: boolean }
/** y: from the top of the drawing. at: index of the point that stands out. */
export interface PlotArea { width: number; slots: Slots; y: (value: number) => number; at: number | null }

type Props = {
  /** Only spoken: "Volume, 13 weeks". */
  title: string;
  points: readonly Point[];
  axis: Axis;
  format: (v: number) => string;
  slotsFor: (width: number) => Slots;
  reading: Reading;
  /** The marks move to other values by themselves. Else a new picture fades in. */
  glides?: boolean;
  testID: string;
  /** The marks, as parts of an Svg. */
  children: (plot: PlotArea) => ReactNode;
};

export const LABEL_SIZE = 12;
/** The line on the ground. */
export const GROUND = TOP + PLOT_HEIGHT;
const LABEL_ROW = 20;
/** Wide enough for "31 Dec". */
const LABEL_WIDTH = 46;
const MOST_SCALE = 1.3;
/** A large dot on the ground is not cut off. */
const BELOW = 8;

const ACTIONS = [{ name: 'increment' }, { name: 'decrement' }, { name: 'activate', label: 'Choose' }];

/** What all charts over time share: grid, texts of the axes, the finger and the screen reader. */
export function ReadArea({ title, points, axis, format, slotsFor, reading, glides = false, testID, children }: Props) {
  const theme = useTheme();
  const fontScale = Math.min(useWindowDimensions().fontScale, MOST_SCALE);
  const [outerWidth, setOuterWidth] = useState(0);
  // Where the screen reader is. It chooses nothing until a double tap.
  const [heard, setHeard] = useState<string | null>(null);

  const ticks = axis.ticks.map(format);
  const axisWidth = axisTextWidth(ticks, LABEL_SIZE * fontScale) + space.s;
  const width = Math.max(0, outerWidth - axisWidth);
  const slots = slotsFor(width);
  const labelWidth = LABEL_WIDTH * fontScale;
  const values = points.map((p) => p.value);
  const y = (value: number) => TOP + PLOT_HEIGHT * (1 - (value - axis.start) / (axis.end - axis.start));
  const indexOf = (key: string | null) => points.findIndex((p) => p.key === key);
  const at = indexOf(reading.at);

  // The gestures are made once and ask here: a new one while the finger moves could lose it.
  const last = useRef<string | null>(null);
  const keyAt = (x: number) => {
    const index = nearestReadable(x - axisWidth, values, slots);
    return index === null ? null : points[index].key;
  };
  const now = useRef({ keyAt, reading });
  now.current = { keyAt, reading };
  const gestures = useMemo(() => {
    const read = (key: string | null) => {
      if (key === last.current) return;
      last.current = key;
      if (key !== null) void Haptics.selectionAsync();
      now.current.reading.onRead(key);
    };
    return {
      pan: {
        // On the JS thread: only a new bar draws something, and that is done by React.
        disableReanimated: true,
        // Up or down belongs to the page.
        activeOffsetX: [-8, 8] as [number, number],
        failOffsetY: [-10, 10] as [number, number],
        onActivate: ({ x }: { x: number }) => read(now.current.keyAt(x)),
        onUpdate: ({ x }: { x: number }) => read(now.current.keyAt(x)),
        onFinalize: () => read(null),
      },
      tap: {
        disableReanimated: true,
        // Without it the start of a quick scroll would choose a bar.
        maxDistance: 8,
        onActivate: ({ x }: { x: number }) => {
          const key = now.current.keyAt(x);
          if (key === null) return;
          setHeard(null);
          now.current.reading.onPick(key);
        },
      },
    };
  }, []);
  const pan = usePanGesture(gestures.pan);
  const tap = useTapGesture(gestures.tap);

  const ready = readable(values);
  const chosen = indexOf(reading.chosen);
  const heardAt = [indexOf(heard), chosen, ready[ready.length - 1] ?? -1].find((i) => i >= 0);
  const onAction = ({ nativeEvent: { actionName } }: AccessibilityActionEvent) => {
    if (heardAt === undefined) return;
    if (actionName === 'activate') reading.onPick(points[heardAt].key);
    else setHeard(points[stepReadable(heardAt, actionName === 'increment' ? 1 : -1, values)].key);
  };
  const spoken = heardAt === undefined ? '' : `${points[heardAt].spoken}${heardAt === chosen ? ', chosen' : ''}`;
  // Other weeks or months are another picture, which fades in.
  const picture = points.map((p) => (glides ? p.key : `${p.key}:${p.value}`)).join(' ');

  return (
    <GestureDetector gesture={pan}>
      <View collapsable={false}>
        <GestureDetector gesture={tap}>
          <View
            testID={`${testID}-plot`}
            collapsable={false}
            onLayout={(event) => setOuterWidth(Math.floor(event.nativeEvent.layout.width))}
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={title}
            accessibilityValue={{ text: spoken }}
            accessibilityActions={ACTIONS}
            onAccessibilityAction={onAction}
            style={{ height: GROUND + LABEL_ROW * fontScale }}
          >
            {width > 0 ? (
              <Animated.View
                key={picture}
                entering={FadeIn.duration(CHANGE_MS)}
                pointerEvents="none"
                importantForAccessibility="no-hide-descendants"
                style={styles.fill}
              >
                <Svg width={width} height={GROUND + BELOW} style={[styles.drawing, { left: axisWidth }]}>
                  {axis.ticks.map((tick) => (
                    <Line key={tick} x1={0} x2={width} y1={y(tick)} y2={y(tick)} stroke={theme.border} strokeWidth={1} />
                  ))}
                  {children({ width, slots, y, at: at < 0 ? null : at })}
                </Svg>
                {ticks.map((text, i) => (
                  <Text
                    key={axis.ticks[i]}
                    numberOfLines={1}
                    maxFontSizeMultiplier={MOST_SCALE}
                    style={[styles.tick, { color: theme.textDim, width: axisWidth - space.s, lineHeight: LINE, top: y(axis.ticks[i]) - (LINE * fontScale) / 2 }]}
                  >
                    {text}
                  </Text>
                ))}
                {labelIndexes(points.length, labelsThatFit(width, labelWidth)).map((i) => (
                  <Text
                    key={points[i].key}
                    numberOfLines={1}
                    maxFontSizeMultiplier={MOST_SCALE}
                    style={[styles.label, {
                      color: theme.textDim, width: labelWidth,
                      left: axisWidth + labelLeft(slots.first + i * slots.spacing, labelWidth, width),
                    }]}
                  >
                    {points[i].label}
                  </Text>
                ))}
              </Animated.View>
            ) : null}
          </View>
        </GestureDetector>
      </View>
    </GestureDetector>
  );
}

const LINE = 16;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  drawing: { position: 'absolute', top: 0 },
  tick: { position: 'absolute', left: 0, fontSize: LABEL_SIZE, textAlign: 'right', fontVariant: ['tabular-nums'] },
  label: { position: 'absolute', bottom: 0, fontSize: LABEL_SIZE, textAlign: 'center' },
});
