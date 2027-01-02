import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Button, Card } from '@/components/ui';
import { space } from '@/theme';

function timeAgo(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return 'less than a minute ago';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours >= 48) return `${Math.floor(hours / 24)} days ago`;
  return minutes % 60 ? `${hours} h ${minutes % 60} min ago` : `${hours} h ago`;
}

/** Its own component, so that only this text redraws. */
function StartedAgo({ startedAt }: { startedAt: number }) {
  const [now, setNow] = useState(() => Date.now());
  useFocusEffect(useCallback(() => {
    const update = () => setNow(Date.now());
    update();
    const timer = setInterval(update, 5000);
    return () => clearInterval(timer);
  }, []));
  return <AppText dim>{`Started ${timeAgo(now - startedAt)}`}</AppText>;
}

interface Props {
  name: string;
  startedAt: number;
  onContinue: () => void;
}

/** The open workout on the first tab. */
export function StartActiveCard({ name, startedAt, onContinue }: Props) {
  return (
    <Card>
      <AppText variant="heading">{name}</AppText>
      <StartedAgo startedAt={startedAt} />
      <View style={styles.action}>
        <Button label="Continue" onPress={onContinue} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  action: { marginTop: space.s },
});
