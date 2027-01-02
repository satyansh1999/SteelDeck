import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View, type AccessibilityActionEvent, type GestureResponderEvent } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { labelIndexes, labelLeft, labelsThatFit, nearestIndex, type Axis, type Slots } from '@/components/charts/scale';
import { space, useTheme } from '@/theme';

/** Room above the top grid line, for half of its label. */
export const TOP = 10;
export const PLOT_HEIGHT = 150;
const LABEL_SIZE = 12;
/** With TOP and PLOT_HEIGHT this makes a chart 180 high. */
const LABEL_ROW = 20;
/** Wide enough for "31 Dec". */
const LABEL_WIDTH = 46;

export interface Item { label: string; value: number }
export interface Info { label: string; onPress: () => void; testID?: string }
export interface Plot { width: number; axisWidth: number; ticks: string[]; selected: number | null }

type Props = {
  title: string;
  items: Item[];
  format: (v: number) => string;
  axis: Axis;
  slotsFor: (width: number) => Slots;
  onPress?: (index: number) => void;
  /** A button after the title that explains it. */
  info?: Info;
  testID?: string;
  children: (plot: Plot) => ReactNode;
};

/**
 * What a line and a bar chart share: the header, the labels below and the tap. The library only
 * draws. A tap anywhere takes the nearest point, because 200 points are too small to hit.
 */
export function ChartFrame({ title, items, format, axis, slotsFor, onPress, info, testID, children }: Props) {
  const theme = useTheme();
  const systemScale = useWindowDimensions().fontScale;
  const fontScale = Math.min(systemScale, 1.3);
  const large = systemScale > 1.15;
  const [outerWidth, setOuterWidth] = useState(0);
  const [chosen, setChosen] = useState<{ index: number; data: string } | null>(null);

  if (items.length === 0) {
    return (
      <Card>
        <View testID={testID} style={styles.empty}>
          <Title title={title} info={info} />
          <AppText dim>Not enough data yet</AppText>
        </View>
      </Card>
    );
  }

  const newest = items.length - 1;
  // With new data or another period the newest is shown again.
  const data = `${items.length}|${items[0].label}|${items[newest].label}|${items[newest].value}`;
  const selected = chosen?.data === data ? chosen.index : null;
  const index = selected ?? newest;
  const ticks = axis.ticks.map(format);
  const axisWidth = Math.ceil(Math.max(...ticks.map((t) => t.length)) * LABEL_SIZE * 0.6 * fontScale) + space.s;
  const width = Math.max(0, outerWidth - axisWidth);
  const slots = slotsFor(width);
  const labelWidth = LABEL_WIDTH * fontScale;

  const choose = (next: number) => setChosen({ index: Math.max(0, Math.min(newest, next)), data });
  const press = (event: GestureResponderEvent) => {
    const at = nearestIndex(event.nativeEvent.locationX - axisWidth, items.length, slots);
    if (at === selected) setChosen(null);
    else choose(at);
    onPress?.(at);
  };
  const onAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'increment') choose(index + 1);
    if (event.nativeEvent.actionName === 'decrement') choose(index - 1);
  };

  return (
    <Card>
      <View testID={testID} style={styles.content}>
        <View style={large ? styles.headerLarge : styles.header}>
          <Title title={title} info={info} />
          <View style={large ? null : styles.values}>
            <Text testID={testID && `${testID}-value`} style={[styles.value, { color: theme.text }]}>{format(items[index].value)}</Text>
            <Text testID={testID && `${testID}-label`} style={[styles.label, { color: theme.textDim }]}>{items[index].label}</Text>
          </View>
        </View>
        <Pressable
          testID={testID && `${testID}-plot`}
          onLayout={(event) => setOuterWidth(Math.floor(event.nativeEvent.layout.width))}
          onPress={press}
          accessibilityRole="adjustable"
          accessibilityLabel={`${title}, ${format(items[newest].value)}`}
          accessibilityValue={{ text: `${items[index].label}, ${format(items[index].value)}` }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={onAction}
        >
          {/* Without touches, so that the place of a tap is always measured from the left edge of the whole chart. */}
          <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
            <View style={styles.plot}>{width > 0 ? children({ width, axisWidth, ticks, selected }) : null}</View>
            <View style={{ height: LABEL_ROW * fontScale, marginLeft: axisWidth }}>
              {width > 0 ? labelIndexes(items.length, labelsThatFit(width, labelWidth)).map((i) => (
                <Text
                  key={i}
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.3}
                  style={[styles.xLabel, {
                    color: theme.textDim, width: labelWidth, left: labelLeft(slots.first + i * slots.spacing, labelWidth, width),
                  }]}
                >
                  {items[i].label}
                </Text>
              )) : null}
            </View>
          </View>
        </Pressable>
      </View>
    </Card>
  );
}

function Title({ title, info }: { title: string; info?: Info }) {
  const theme = useTheme();
  return (
    <View style={styles.titleRow}>
      <AppText variant="heading" style={styles.title}>{title}</AppText>
      {info ? (
        <Pressable
          testID={info.testID}
          onPress={info.onPress}
          accessibilityRole="button"
          accessibilityLabel={info.label}
          style={({ pressed }) => [styles.info, pressed && styles.pressed]}
        >
          <Ionicons name="information-circle-outline" size={20} color={theme.textDim} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { gap: space.xs },
  content: { gap: space.m },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: space.m },
  headerLarge: { gap: space.xs },
  titleRow: { flexDirection: 'row', alignItems: 'center', flexGrow: 1, flexShrink: 1 },
  title: { flexShrink: 1 },
  // The margin keeps the header as high as its text.
  info: { width: 48, height: 48, marginVertical: -12, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
  values: { alignItems: 'flex-end' },
  value: { fontSize: 20, fontWeight: '600', fontVariant: ['tabular-nums'] },
  label: { fontSize: 14 },
  // The library reserves more room below than it needs. The labels have to follow the axis directly.
  plot: { height: TOP + PLOT_HEIGHT },
  xLabel: { position: 'absolute', bottom: 0, fontSize: LABEL_SIZE, textAlign: 'center' },
});
