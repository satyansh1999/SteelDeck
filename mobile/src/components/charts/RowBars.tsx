import { StyleSheet, View } from 'react-native';
import { RowBar } from '@/components/charts/RowBar';
import { RowGround } from '@/components/charts/RowGround';
import { AppText, Tap } from '@/components/ui';
import { useLargeText } from '@/hooks/useLargeText';
import { space } from '@/theme';

interface Range { min: number; max: number }
/** about: a second line below the name. */
interface BarRow { key: string; name: string; about?: string; value: number; text: string; spoken: string }

type Props = {
  rows: readonly BarRow[];
  /** A band through all rows. */
  range?: Range;
  chosen: string | null;
  onPick: (key: string) => void;
  /** The bars grow from 0 when they are drawn for the first time. */
  rise?: boolean;
  testID: string;
};

const ROW = 48;
/** Of the bar alone, below its texts. */
const LARGE_BAR = 28;

/** One bar for each row. The whole row is the button. */
export function RowBars({ rows, range, chosen, onPick, rise = false, testID }: Props) {
  const large = useLargeText();
  const some = rows.some((r) => r.about);
  const most = Math.max(range?.max ?? 0, ...rows.map((r) => r.value));
  return (
    <View testID={testID}>
      {rows.map(({ key, name, about, value, text, spoken }) => {
        const bar = <RowBar value={value} most={most} range={range} height={large ? LARGE_BAR : ROW} rise={rise} />;
        const names = (
          <>
            <AppText style={large ? null : styles.small}>{name}</AppText>
            {about ? <AppText variant="small" dim={key !== chosen}>{about}</AppText> : null}
          </>
        );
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
                  <View style={styles.grow}>{names}</View>
                  <AppText style={styles.value}>{text}</AppText>
                </View>
                {bar}
              </>
            ) : (
              <>
                <View style={some ? styles.wide : styles.name}>{names}</View>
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

const styles = StyleSheet.create({
  row: { minHeight: ROW, flexDirection: 'row', alignItems: 'center', gap: space.s },
  rowLarge: { minHeight: 64, justifyContent: 'center' },
  texts: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  grow: { flex: 1 },
  small: { fontSize: 14 },
  name: { width: 92 },
  wide: { width: 112 },
  value: { fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
  beside: { minWidth: 36, textAlign: 'right' },
});
