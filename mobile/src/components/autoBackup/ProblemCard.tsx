import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import type { Problem } from '@/autoBackup/settings';
import { dateTimeText, PROBLEM_TEXTS } from '@/autoBackup/texts';
import { AppText, Tap } from '@/components/ui';
import { CHANGE_MS } from '@/motion';
import { cardRadius, space, useTheme } from '@/theme';

type Props = { problem: Problem; since: number | null; disabled: boolean; onSolve: () => void };

/** What went wrong, and the one thing to do about it. */
export function ProblemCard({ problem, since, disabled, onSolve }: Props) {
  const theme = useTheme();
  const { text, action } = PROBLEM_TEXTS[problem];
  return (
    <Animated.View
      entering={FadeIn.duration(CHANGE_MS)}
      testID="auto-backup-problem"
      style={[styles.card, { backgroundColor: theme.card, borderColor: theme.danger }]}
    >
      <Ionicons name="alert-circle" size={24} color={theme.danger} importantForAccessibility="no" accessibilityElementsHidden />
      <View style={styles.texts}>
        <Text accessibilityLiveRegion="assertive" style={[styles.text, { color: theme.text }]}>{text}</Text>
        {since === null ? null : <AppText variant="small" dim>{`Noticed on ${dateTimeText(since)}`}</AppText>}
        <Tap
          testID="auto-backup-solve" onPress={onSolve} disabled={disabled}
          accessibilityRole="button" accessibilityLabel={action} accessibilityState={{ disabled }}
          style={[styles.action, disabled && styles.disabled]}
        >
          <AppText style={[styles.label, { color: theme.accent }]}>{action}</AppText>
        </Tap>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', gap: space.m, borderRadius: cardRadius, borderWidth: 1.5, paddingHorizontal: space.l, paddingTop: space.l, paddingBottom: space.xs },
  texts: { flex: 1, gap: space.xs },
  text: { fontSize: 16 },
  action: { alignSelf: 'flex-start', minWidth: 48, minHeight: 48, justifyContent: 'center' },
  disabled: { opacity: 0.4 },
  label: { fontWeight: '600' },
});
