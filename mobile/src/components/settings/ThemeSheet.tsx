import { StyleSheet, View } from 'react-native';
import { ChoiceSheet } from '@/components/ui';
import { chooseTheme, radius, space, themeList, useShade, useThemeKey, type Theme } from '@/theme';

/** A small picture of a screen: the page, a card on it, and the main colors. */
function Swatch({ colors }: { colors: Theme }) {
  return (
    <View style={[styles.swatch, { backgroundColor: colors.background, borderColor: colors.border }]}>
      <View style={[styles.bar, { backgroundColor: colors.card }]} />
      <View style={styles.dots}>
        {[colors.accent, colors.ember, colors.accentSoft].map((color, i) => (
          <View key={i} style={[styles.dot, { backgroundColor: color }]} />
        ))}
      </View>
    </View>
  );
}

/** One row for each color theme. A tap changes the whole app at once, and this sheet with it. */
export function ThemeSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const chosen = useThemeKey();
  const shade = useShade();
  return (
    <ChoiceSheet
      visible={visible}
      title="Color theme"
      hint="Each has a light and a dark variant."
      testID="theme-sheet"
      options={themeList.map(({ key, name, hint, [shade]: colors }) => ({
        key, label: name, hint, testID: `theme-${key}`, leading: <Swatch colors={colors} />,
      }))}
      value={chosen}
      onChoose={(key) => { if (key !== chosen) chooseTheme(key); }}
      stayOpen
      onClose={onClose}
    />
  );
}

const styles = StyleSheet.create({
  swatch: { width: 64, height: 48, marginVertical: space.xs, borderRadius: radius, borderWidth: 1, alignItems: 'center', justifyContent: 'center', gap: space.xs },
  bar: { width: 40, height: 10, borderRadius: 3 },
  dots: { flexDirection: 'row', gap: 3 },
  dot: { width: 14, height: 14, borderRadius: 7 },
});
