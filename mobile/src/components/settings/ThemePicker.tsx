import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, useColorScheme, View } from 'react-native';
import { AppText, Card } from '@/components/ui';
import { chooseTheme, space, useTheme, useThemeKey } from '@/theme';
import { THEME_KEYS, THEMES } from '@/themes';

/** One row per color theme. A tap changes the whole app at once. */
export function ThemePicker() {
  const theme = useTheme();
  const chosen = useThemeKey();
  const mode = useColorScheme() === 'dark' ? 'dark' : 'light';
  return (
    <Card>
      <View accessibilityRole="radiogroup">
        {THEME_KEYS.map((key, i) => {
          const { name, [mode]: colors } = THEMES[key];
          const selected = key === chosen;
          return (
            <Pressable
              key={key}
              testID={`theme-${key}`}
              onPress={() => { if (!selected) chooseTheme(key); }}
              accessibilityRole="radio"
              accessibilityLabel={name}
              accessibilityState={{ checked: selected }}
              style={({ pressed }) => [
                styles.row, i > 0 && [styles.line, { borderTopColor: theme.border }], pressed && styles.pressed,
              ]}
            >
              <View style={styles.dots}>
                <View style={[styles.dot, { backgroundColor: colors.accent }]} />
                <View style={[styles.dot, { backgroundColor: colors.ember }]} />
              </View>
              <AppText style={[styles.name, selected && styles.chosen]}>{name}</AppText>
              {selected ? <Ionicons name="checkmark" size={24} color={theme.accent} /> : null}
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.m },
  line: { borderTopWidth: StyleSheet.hairlineWidth },
  pressed: { opacity: 0.7 },
  dots: { flexDirection: 'row', gap: space.xs },
  dot: { width: 24, height: 24, borderRadius: 12 },
  name: { flex: 1 },
  chosen: { fontWeight: '600' },
});
