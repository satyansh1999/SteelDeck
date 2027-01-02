import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui';
import { radius, space, useTheme } from '@/theme';

export interface Choice {
  label: string;
  /** Read out instead of the label, for example "3 workouts a week" for "3". */
  spoken?: string;
  testID: string;
  selected: boolean;
  onPress: () => void;
}

/** Choices of equal width in one row. Only one of them is selected. */
export function ChoiceRow({ choices }: { choices: Choice[] }) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      {choices.map(({ label, spoken, testID, selected, onPress }) => (
        <Pressable
          key={testID}
          testID={testID}
          onPress={() => { if (!selected) onPress(); }}
          accessibilityRole="button"
          accessibilityLabel={spoken ?? label}
          accessibilityState={{ selected }}
          style={({ pressed }) => [
            styles.choice,
            selected
              ? [styles.selected, { backgroundColor: theme.accentSoft, borderColor: theme.accent }]
              : { borderColor: theme.outline },
            pressed && styles.pressed,
          ]}
        >
          <AppText style={[styles.label, selected && styles.chosen]}>{label}</AppText>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.xs },
  choice: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: space.s,
    borderRadius: radius,
    borderWidth: 1,
  },
  selected: { borderWidth: 1.5 },
  pressed: { opacity: 0.7 },
  label: { fontSize: 15, textAlign: 'center' },
  chosen: { fontWeight: '600' },
});
