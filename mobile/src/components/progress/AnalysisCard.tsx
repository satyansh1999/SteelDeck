import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, LayoutAnimationConfig } from 'react-native-reanimated';
import { AppText, Card, Tap } from '@/components/ui';
import { useLargeText } from '@/hooks/useLargeText';
import { PRESS_MS } from '@/motion';
import { space, useTheme } from '@/theme';

/** For a button that comes with a choice. */
const APPEAR = FadeIn.duration(PRESS_MS);

type Props = {
  title: string;
  /** The filters of the tab, "Chest · Push": further down their chips are out of sight. */
  filter?: string;
  /** Below the title, also if the section is empty. */
  head?: ReactNode;
  number?: { value: string; unit?: string; spoken: string };
  detail?: string;
  note?: string;
  /** Too little to show: then only the title, `head` and this text. */
  empty?: string;
  onSeeWorkouts?: () => void;
  /** "week of 14 Dec 2026", only spoken. */
  seeWorkoutsOf?: string;
  more?: { label: string; onPress: () => void };
  children?: ReactNode;
  testID: string;
};

/** One section of Progress. The number follows the finger on the chart, and nothing below it moves. */
export function AnalysisCard({ title, filter, head, number, detail, note, empty, onSeeWorkouts, seeWorkoutsOf, more, children, testID }: Props) {
  const theme = useTheme();
  const large = useLargeText();
  const dim = { color: theme.textDim };
  return (
    <Card>
      <View testID={testID}>
        <View style={large ? null : styles.header}>
          <AppText variant="heading">{title}</AppText>
          {filter ? <Text numberOfLines={1} style={[styles.small, dim, large ? null : styles.filter]}>{filter}</Text> : null}
        </View>
        {head}
        {empty !== undefined ? <Text testID={`${testID}-empty`} style={[styles.small, styles.empty, dim]}>{empty}</Text> : (
          <>
            {number ? (
              <Text
                testID={`${testID}-number`}
                accessibilityLabel={number.spoken}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
                maxFontSizeMultiplier={1.2}
                style={[styles.number, { color: theme.text }]}
              >
                {number.value}
                {number.unit ? <Text style={[styles.unit, dim]}>{` ${number.unit}`}</Text> : null}
              </Text>
            ) : null}
            {number || detail ? (
              // Without a text the line stays, so that the chart does not jump under the finger.
              <Text testID={`${testID}-detail`} numberOfLines={number ? 1 : undefined} style={[styles.small, dim]}>{detail || ' '}</Text>
            ) : null}
            {children ? <View style={styles.content}>{children}</View> : null}
            {note ? <Text testID={`${testID}-note`} style={[styles.small, styles.note, dim]}>{note}</Text> : null}
            <LayoutAnimationConfig skipEntering>
              {onSeeWorkouts || more ? (
                <View style={[styles.buttons, large ? null : styles.beside]}>
                  {onSeeWorkouts ? (
                    <Animated.View entering={APPEAR}>
                      <TextButton
                        label="See workouts"
                        spoken={seeWorkoutsOf ? `See workouts, ${seeWorkoutsOf}` : undefined}
                        onPress={onSeeWorkouts}
                        testID={`${testID}-see`}
                      />
                    </Animated.View>
                  ) : null}
                  {more ? <TextButton label={more.label} onPress={more.onPress} testID={`${testID}-more`} /> : null}
                </View>
              ) : null}
            </LayoutAnimationConfig>
          </>
        )}
      </View>
    </Card>
  );
}

function TextButton({ label, spoken = label, onPress, testID }: { label: string; spoken?: string; onPress: () => void; testID: string }) {
  const theme = useTheme();
  return (
    <Tap testID={testID} onPress={onPress} accessibilityRole="button" accessibilityLabel={spoken} style={styles.button}>
      <AppText style={[styles.label, { color: theme.accent }]}>{label}</AppText>
    </Tap>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.m },
  filter: { flexShrink: 1 },
  small: { fontSize: 13 },
  empty: { marginTop: space.xs },
  number: { marginTop: space.xs, fontSize: 28, fontWeight: '700', fontVariant: ['tabular-nums'] },
  unit: { fontSize: 16, fontWeight: '600' },
  content: { marginTop: space.m },
  note: { marginTop: space.s },
  // The button has its own space around the text.
  buttons: { marginTop: space.xs, marginBottom: -space.s, alignItems: 'flex-start' },
  beside: { flexDirection: 'row', gap: space.xl },
  button: { minHeight: 48, minWidth: 48, justifyContent: 'center' },
  label: { fontWeight: '600' },
});
