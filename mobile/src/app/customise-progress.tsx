import * as Haptics from 'expo-haptics';
import { Stack } from 'expo-router';
import { useCallback, useMemo, useRef } from 'react';
import { Alert, StyleSheet, Text, View, type HostInstance } from 'react-native';
import { DEFAULT_LAYOUT, hiddenOf, hide, isDefault, move, show, type ProgressLayout } from '@/analytics/sections/layout';
import { SECTIONS, type SectionKey } from '@/analytics/sections/types';
import { changeLayout, useProgressLayout } from '@/components/customise/progressLayout';
import { SectionRow, type RowActions } from '@/components/customise/SectionRow';
import { say, useFocusNext } from '@/components/customise/useSpeech';
import { sectionName } from '@/components/progress/shared';
import { AppText, DragList, Screen, Tap, type DragItem, type DragListRef } from '@/components/ui';
import { space, useTheme } from '@/theme';

const placeIn = (layout: ProgressLayout, key: SectionKey) => `${layout.indexOf(key) + 1} of ${layout.length}`;
const felt = () => { Haptics.selectionAsync().catch(() => {}); };

/** Chooses which sections Progress shows, and in which order. Every change is stored at once. */
export default function CustomiseProgressScreen() {
  const layout = useProgressLayout();
  const hidden = hiddenOf(layout);
  const list = useRef<DragListRef>(null);
  const { spot, focusNext } = useFocusNext();

  const actions = useMemo((): RowActions => ({
    spot,
    onMove: (key, by) => {
      const { before, after } = changeLayout((now) => move(now, now.indexOf(key), now.indexOf(key) + by));
      if (after === before) return;
      felt();
      list.current?.keepInView(key);
      focusNext(key);
      say(`${sectionName(key)}, ${placeIn(after, key)}`);
    },
    onHide: (key) => {
      const { before, after } = changeLayout((now) => hide(now, key));
      if (after === before) return;
      felt();
      focusNext(after[before.indexOf(key)] ?? 'hidden');
      say(`${sectionName(key)} is hidden`);
    },
    onShow: (key) => {
      const { before, after } = changeLayout((now) => show(now, key));
      if (after === before) return;
      felt();
      focusNext(hiddenOf(after)[hiddenOf(before).indexOf(key)] ?? 'shown');
      say(`${sectionName(key)} is shown, ${placeIn(after, key)}`);
    },
  }), [spot, focusNext]);

  const onDrop = useCallback((dropped: string, to: number) => {
    const key = dropped as SectionKey;
    const { before, after } = changeLayout((now) => move(now, now.indexOf(key), to));
    if (after !== before) say(`${sectionName(key)}, ${placeIn(after, key)}`);
  }, []);

  const reset = () => {
    changeLayout(() => DEFAULT_LAYOUT);
    list.current?.toTop();
  };
  const askReset = () => Alert.alert(
    'Reset the sections?',
    'The standard sections are shown in their first order. What you have chosen inside them stays.',
    [{ text: 'Cancel', style: 'cancel' }, { text: 'Reset', onPress: reset }],
  );

  const row = (key: SectionKey, place: number): DragItem => ({
    key,
    drags: place > 0,
    node: <SectionRow id={key} name={sectionName(key)} about={aboutOf(key)} place={place} count={layout.length} actions={actions} />,
  });
  const text = (key: string, words: string): DragItem => ({ key, drags: false, node: <AppText variant="small" dim style={styles.text}>{words}</AppText> });
  const heading = (key: string, words: string): DragItem => ({ key, drags: false, node: <Heading spot={(view) => spot(key, view)}>{words}</Heading> });
  const items = [
    text('hint', 'Drag a section by its handle to move it.'),
    heading('shown', `Shown · ${layout.length}`),
    ...layout.map((key, i) => row(key, i + 1)),
    ...(layout.length === 0 ? [text('none_shown', 'No sections are shown. Add some from the list below.')] : []),
    heading('hidden', `Hidden · ${hidden.length}`),
    ...hidden.map((key) => row(key, 0)),
    ...(hidden.length === 0 ? [text('none_hidden', 'All sections are shown.')] : []),
  ];

  return (
    <Screen>
      <Stack.Screen options={{ headerRight: () => <Reset disabled={isDefault(layout)} onPress={askReset} /> }} />
      <View style={styles.list}><DragList ref={list} testID="customise-list" items={items} onDrop={onDrop} /></View>
    </Screen>
  );
}

const aboutOf = (key: SectionKey): string => SECTIONS.find((s) => s.key === key)?.about ?? '';

/** Gets the focus of a screen reader when the last row of its list has gone. */
function Heading({ children, spot }: { children: string; spot: (view: HostInstance | null) => void }) {
  const theme = useTheme();
  return <Text ref={spot} accessibilityRole="header" style={[styles.heading, { color: theme.accent }]}>{children}</Text>;
}

function Reset({ disabled, onPress }: { disabled: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Tap
      testID="customise-reset"
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel="Reset"
      accessibilityState={{ disabled }}
      style={[styles.reset, disabled && styles.disabled]}
    >
      <AppText maxFontSizeMultiplier={1.3} style={[styles.resetText, { color: theme.accent }]}>Reset</AppText>
    </Tap>
  );
}

const styles = StyleSheet.create({
  // Undoes the padding of Screen, so that the list scrolls up to the edges.
  list: { flex: 1, margin: -space.l },
  text: { paddingVertical: space.xs },
  heading: { fontSize: 14, fontWeight: '600', paddingTop: space.m },
  reset: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s },
  resetText: { fontWeight: '600' },
  disabled: { opacity: 0.4 },
});
