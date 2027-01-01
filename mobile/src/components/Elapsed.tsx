import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { AppText } from '@/components/ui';
import { formatDuration } from '@/format/format';

/** The running time. It has its own clock, so that only this text redraws every second. */
export function Elapsed({ startedAt }: { startedAt: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return <AppText style={styles.time}>{formatDuration(Math.floor((now - startedAt) / 1000))}</AppText>;
}

const styles = StyleSheet.create({
  time: { fontSize: 18, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
