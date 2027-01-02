import { StyleSheet, View } from 'react-native';
import { AppText, Button, Card, Tap } from '@/components/ui';
import { space, useTheme } from '@/theme';

type Props = {
  id: string;
  name: string;
  /** "Last done 5 days ago" */
  lastDone: string;
  exercises: string;
  onOpen: () => void;
  onStart: () => void;
};

/** The routine whose turn it is, with the only filled button of the first tab. */
export function NextUpCard({ id, name, lastDone, exercises, onOpen, onStart }: Props) {
  const theme = useTheme();
  return (
    <Card>
      <View testID="next-up">
        <Tap
          testID={`routine-${id}`}
          onPress={onOpen}
          scale={0.98}
          accessibilityRole="button"
          accessibilityLabel={`Next up: ${name}, ${lastDone}, ${exercises}`}
          accessibilityHint="Opens the routine"
          style={styles.texts}
        >
          <AppText variant="small" style={[styles.label, { color: theme.accent }]}>Next up</AppText>
          <AppText style={styles.name}>{name}</AppText>
          <AppText variant="small" dim>{lastDone}</AppText>
          <AppText variant="small" dim>{exercises}</AppText>
        </Tap>
      </View>
      <View style={styles.action}>
        <Button label="Start" accessibilityLabel={`Start ${name}`} onPress={onStart} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  texts: { gap: space.xs, minHeight: 48 },
  label: { fontWeight: '600' },
  name: { fontSize: 20, fontWeight: '700' },
  action: { marginTop: space.m },
});
