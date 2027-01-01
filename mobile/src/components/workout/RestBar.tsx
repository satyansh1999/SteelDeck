import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/ui';
import { formatDuration } from '@/format/format';
import { space, useTheme } from '@/theme';
import { remainingS, type Rest } from '@/timer/restTimer';
import { useRest } from '@/timer/useRest';

const TICK_MS = 250;
/** Later than this, the rest ended while the app was away. The notification already told the user. */
const JUST_ENDED_MS = 1500;

/** Removes a rest that is over and vibrates if the user is looking at the app. */
function endRest(rest: Rest) {
  const { rest: current, load } = useRest.getState();
  if (current !== rest) return; // already ended or changed
  load(); // not stop(): that would cancel the notification that rings right now
  const justEnded = Date.now() - rest.endsAt < JUST_ENDED_MS;
  if (useRest.getState().rest || !justEnded || AppState.currentState !== 'active') return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

/** The running rest. Shows nothing when there is none. */
export function RestBar() {
  const theme = useTheme();
  const rest = useRest((s) => s.rest);
  const add = useRest((s) => s.add);
  const stop = useRest((s) => s.stop);
  const [, redraw] = useState(0);

  // After a restart of the app the rest is only in the database.
  useEffect(() => useRest.getState().load(), []);

  useEffect(() => {
    if (!rest) return;
    const tick = () => {
      if (remainingS(rest, Date.now()) === 0) endRest(rest);
      else redraw((n) => n + 1);
    };
    const timer = setInterval(tick, TICK_MS);
    // Timers stand still in the background, so look at the clock at once after coming back.
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') tick();
    });
    return () => {
      clearInterval(timer);
      appState.remove();
    };
  }, [rest]);

  const now = Date.now();
  const left = rest ? remainingS(rest, now) : 0;
  if (!rest || left === 0) return null;
  const part = Math.min(1, (rest.endsAt - now) / (rest.totalS * 1000));
  return (
    <View style={styles.bar}>
      <View style={[styles.track, { backgroundColor: theme.border }]}>
        <View style={[styles.line, { backgroundColor: theme.accent, width: `${part * 100}%` }]} />
      </View>
      <View style={styles.row}>
        <Text testID="rest-time" accessibilityRole="timer" style={[styles.time, { color: theme.text }]}>
          {formatDuration(left)}
        </Text>
        <View style={styles.buttons}>
          <Button label="-15" kind="plain" onPress={() => add(-15)} />
          <Button label="+15" kind="plain" onPress={() => add(15)} />
          <Button label="Skip" onPress={stop} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { gap: space.s },
  track: { height: 4, borderRadius: 2, overflow: 'hidden' },
  line: { height: 4, borderRadius: 2 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.s },
  time: { fontSize: 32, fontWeight: '600', fontVariant: ['tabular-nums'] },
  buttons: { flexDirection: 'row', gap: space.s },
});
