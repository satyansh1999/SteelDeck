import Ionicons from '@expo/vector-icons/Ionicons';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';
import { PillGround } from '@/components/filter/PillGround';
import { AppText, Tap } from '@/components/ui';
import { CHANGE_MS } from '@/motion';
import { space, useTheme } from '@/theme';

export interface FilterChip {
  key: string;
  name: string;
  /** What is chosen, null = nothing. */
  value: string | null;
  /** The whole sentence for the screen reader with all values: "Muscle: Chest, Back". */
  spoken?: string;
  onOpen: () => void;
  onClear: () => void;
}

type Props = { chips: readonly FilterChip[]; onClearAll: () => void; testID?: string };

/** Knows nothing about workouts. It reaches to both edges of a page with a padding of `space.l`. */
export function FilterBar({ chips, onClearAll, testID }: Props) {
  const theme = useTheme();
  return (
    <ScrollView
      testID={testID}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={styles.scroller}
      contentContainerStyle={styles.content}
    >
      {chips.map((chip) => (
        // The others glide when this one gets wider or narrower.
        <Animated.View key={chip.key} layout={LinearTransition.duration(CHANGE_MS)}>
          <Chip chip={chip} />
        </Animated.View>
      ))}
      {chips.some((chip) => chip.value !== null) ? (
        <Animated.View layout={LinearTransition.duration(CHANGE_MS)}>
          <Tap testID="filter-clear-all" onPress={onClearAll} accessibilityRole="button" accessibilityLabel="Clear all filters" style={styles.all}>
            <AppText style={[styles.label, styles.chosen, { color: theme.accent }]}>Clear all</AppText>
          </Tap>
        </Animated.View>
      ) : null}
    </ScrollView>
  );
}

function Chip({ chip: { key, name, value, spoken, onOpen, onClear } }: { chip: FilterChip }) {
  const theme = useTheme();
  const isSet = value !== null;
  return (
    <View style={[styles.chip, isSet && styles.most]}>
      <PillGround selected={isSet} />
      <Tap
        testID={`filter-${key}`}
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={spoken ?? (isSet ? `${name}: ${value}` : name)}
        style={[styles.open, isSet && styles.openSet]}
      >
        <Text numberOfLines={1} style={[styles.label, styles.shrink, isSet && styles.chosen, { color: theme.text }]}>{value ?? name}</Text>
        {isSet ? null : <Ionicons name="chevron-down" size={16} color={theme.textDim} />}
      </Tap>
      {isSet ? (
        <Tap testID={`filter-${key}-clear`} onPress={onClear} accessibilityRole="button" accessibilityLabel={`Remove filter ${name}`} style={styles.clear}>
          <Ionicons name="close" size={18} color={theme.text} />
        </Tap>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  scroller: { flexGrow: 0, marginHorizontal: -space.l },
  content: { paddingHorizontal: space.l, gap: space.s },
  chip: { flexDirection: 'row', minHeight: 48 },
  most: { maxWidth: 200 },
  // 48 to touch in both directions, also with a short word.
  open: { flexShrink: 1, minWidth: 48, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.m },
  openSet: { paddingRight: 0 },
  shrink: { flexShrink: 1 },
  clear: { width: 40, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  all: { minHeight: 48, justifyContent: 'center', paddingHorizontal: space.s },
  label: { fontSize: 14 },
  chosen: { fontWeight: '600' },
});
