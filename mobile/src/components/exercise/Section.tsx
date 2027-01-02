import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AppText, Card } from '@/components/ui';
import { space, useTheme } from '@/theme';

type Props = {
  title: string;
  /** Beside the heading, for example a number of workouts. */
  side?: { text: string; testID: string };
  /** A sentence below the heading. */
  hint?: string;
  children: ReactNode;
};

/** A heading and one card with rows. */
export function Section({ title, side, hint, children }: Props) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        <AppText variant="heading" style={styles.title}>{title}</AppText>
        {side ? <Text testID={side.testID} style={[styles.side, { color: theme.textDim }]}>{side.text}</Text> : null}
      </View>
      {hint ? <AppText variant="small" dim>{hint}</AppText> : null}
      <Card>{children}</Card>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.s },
  heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space.s },
  title: { flexGrow: 1 },
  side: { fontSize: 13 },
});
