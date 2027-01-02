import { StyleSheet, View } from 'react-native';
import Svg, { Line, Rect } from 'react-native-svg';
import { percentOf } from '@/components/charts/marks';
import { RowGround } from '@/components/charts/RowGround';
import { AppText, Tap } from '@/components/ui';
import { useLargeText } from '@/hooks/useLargeText';
import { space, useTheme } from '@/theme';

interface Range { min: number; max: number }
interface BarRow { key: string; name: string; value: number; text: string; spoken: string }

type Props = {
  rows: readonly BarRow[];
  /** A band through all rows. */
  range?: Range;
  chosen: string | null;
  onPick: (key: string) => void;
  testID: string;
};

const ROW = 48;
const BAR = 12;
/** Of the bar alone, below its texts. */
const LARGE_BAR = 28;

/** One bar for each row. The whole row is the button. */
export function RowBars({ rows, range, chosen, onPick, testID }: Props) {
  const large = useLargeText();
  const most = Math.max(range?.max ?? 0, ...rows.map((r) => r.value));
  return (
    <View testID={testID}>
      {rows.map(({ key, name, value, text, spoken }) => {
        const bar = <Bar value={value} most={most} range={range} height={large ? LARGE_BAR : ROW} />;
        return (
          <Tap
            key={key}
            testID={`${testID}-${key}`}
            scale={0.98}
            onPress={() => onPick(key)}
            accessibilityRole="button"
            accessibilityLabel={spoken}
            accessibilityState={{ selected: key === chosen }}
            style={large ? styles.rowLarge : styles.row}
          >
            <RowGround shown={key === chosen} />
            {large ? (
              <>
                <View style={styles.texts}>
                  <AppText style={styles.grow}>{name}</AppText>
                  <AppText style={styles.value}>{text}</AppText>
                </View>
                {bar}
              </>
            ) : (
              <>
                <AppText style={styles.name}>{name}</AppText>
                <View style={styles.grow}>{bar}</View>
                <AppText style={[styles.value, styles.beside]}>{text}</AppText>
              </>
            )}
          </Tap>
        );
      })}
    </View>
  );
}

/** In percent, so that nothing has to be measured. The bands of all rows touch and look like one. */
function Bar({ value, most, range, height }: { value: number; most: number; range?: Range; height: number }) {
  const theme = useTheme();
  const at = (v: number) => `${percentOf(v, most)}%`;
  return (
    <Svg width="100%" height={height}>
      {range ? (
        <>
          <Rect x={at(range.min)} y={0} width={at(range.max - range.min)} height={height} fill={theme.accentSoft} />
          {[range.min, range.max].map((edge) => (
            <Line key={edge} x1={at(edge)} x2={at(edge)} y1={0} y2={height} stroke={theme.outline} strokeWidth={1} />
          ))}
        </>
      ) : null}
      {value > 0 ? <Rect x={0} y={(height - BAR) / 2} width={at(value)} height={BAR} rx={BAR / 2} fill={theme.accent} /> : null}
    </Svg>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: ROW, flexDirection: 'row', alignItems: 'center', gap: space.s },
  rowLarge: { minHeight: 64, justifyContent: 'center' },
  texts: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  grow: { flex: 1 },
  name: { width: 92, fontSize: 14 },
  value: { fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
  beside: { minWidth: 36, textAlign: 'right' },
});
