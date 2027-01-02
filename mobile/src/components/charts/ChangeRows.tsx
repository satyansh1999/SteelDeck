import { StyleSheet, View } from 'react-native';
import Svg, { Line, Rect } from 'react-native-svg';
import { percentOf } from '@/components/charts/marks';
import { PALE } from '@/components/charts/TimeBars';
import { AppText, Tap } from '@/components/ui';
import { useLargeText } from '@/hooks/useLargeText';
import { space, useTheme } from '@/theme';

type Props = {
  rows: readonly { key: string; name: string; change: number; text: string; detail: string; spoken: string }[];
  onPress: (key: string) => void;
  testID: string;
};

const HEIGHT = 24;
const BAR = 12;

/** More to the right, less to the left. Two shades of one color, because less is not bad. */
export function ChangeRows({ rows, onPress, testID }: Props) {
  const large = useLargeText();
  const most = Math.max(...rows.map((r) => Math.abs(r.change)));
  return (
    <View testID={testID}>
      {rows.map(({ key, name, change, text, detail, spoken }) => (
        <Tap
          key={key}
          testID={`${testID}-${key}`}
          scale={0.98}
          onPress={() => onPress(key)}
          accessibilityRole="button"
          accessibilityLabel={spoken}
          accessibilityHint="Shows the workouts"
          style={[styles.row, large ? null : styles.beside]}
        >
          <View style={large ? null : styles.texts}>
            <View style={styles.title}>
              <AppText>{name}</AppText>
              <AppText style={styles.change}>{text}</AppText>
            </View>
            <AppText variant="small" dim>{detail}</AppText>
          </View>
          <View style={large ? null : styles.bar}><Bar change={change} most={most} /></View>
        </Tap>
      ))}
    </View>
  );
}

function Bar({ change, most }: { change: number; most: number }) {
  const theme = useTheme();
  const long = percentOf(Math.abs(change), most) / 2;
  const less = change < 0;
  return (
    <Svg width="100%" height={HEIGHT}>
      <Rect
        x={`${less ? 50 - long : 50}%`}
        y={(HEIGHT - BAR) / 2}
        width={`${long}%`}
        height={BAR}
        rx={2}
        fill={theme.accent}
        fillOpacity={less ? PALE : 1}
        stroke={theme.accent}
        strokeWidth={less ? 1 : 0}
      />
      <Line x1="50%" x2="50%" y1={0} y2={HEIGHT} stroke={theme.outline} strokeWidth={1} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 64, justifyContent: 'center', gap: space.s, paddingVertical: space.s },
  beside: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start' },
  texts: { flex: 1 },
  title: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s },
  change: { fontWeight: '600', fontVariant: ['tabular-nums'] },
  bar: { width: 112 },
});
