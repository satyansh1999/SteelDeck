import { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, View, type LayoutRectangle, type ScrollViewInstance } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { PillGround } from '@/components/filter/PillGround';
import { AppText, Tap } from '@/components/ui';
import { space } from '@/theme';

type Props<K extends string> = {
  options: readonly { key: K; label: string }[];
  value: K;
  onChange: (key: K) => void;
  testID?: string;
};

/** A row of chips, one is always selected. It reaches to both edges of a page with a padding of `space.l`. */
export function TimeChips<K extends string>({ options, value, onChange, testID }: Props<K>) {
  const still = useReducedMotion();
  const scroller = useRef<ScrollViewInstance>(null);
  const places = useRef(new Map<K, LayoutRectangle>());
  const width = useRef(0);
  const shown = useRef(false);

  /** Puts the selected chip into the middle, as far as the row can be scrolled. */
  const show = (animated: boolean) => {
    const place = places.current.get(value);
    if (!place || width.current === 0) return;
    shown.current = true;
    scroller.current?.scrollTo({ x: Math.max(0, place.x + space.l + place.width / 2 - width.current / 2), animated });
  };
  useEffect(() => show(!still), [value]);

  return (
    <ScrollView
      ref={scroller}
      testID={testID}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      onLayout={(event) => {
        width.current = event.nativeEvent.layout.width;
        show(false);
      }}
      style={styles.scroller}
      contentContainerStyle={styles.content}
    >
      <View style={styles.row} accessibilityRole="radiogroup">
        {options.map(({ key, label }) => (
          <Tap
            key={key}
            testID={`time-${key}`}
            onPress={() => { if (key !== value) onChange(key); }}
            onLayout={(event) => {
              places.current.set(key, event.nativeEvent.layout);
              // Only at first: a chip also gets wider when it is chosen, and that must not stop the movement.
              if (key === value && !shown.current) show(false);
            }}
            accessibilityRole="radio"
            accessibilityLabel={label}
            accessibilityState={{ checked: key === value }}
            style={styles.chip}
          >
            <PillGround selected={key === value} />
            <AppText style={[styles.label, key === value && styles.chosen]}>{label}</AppText>
          </Tap>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroller: { flexGrow: 0, marginHorizontal: -space.l },
  content: { paddingHorizontal: space.l },
  row: { flexDirection: 'row', gap: space.s },
  chip: { minHeight: 48, justifyContent: 'center', paddingHorizontal: space.m, paddingVertical: space.s },
  label: { fontSize: 14 },
  chosen: { fontWeight: '600' },
});
