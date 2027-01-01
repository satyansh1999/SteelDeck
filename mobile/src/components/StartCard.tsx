import { StyleSheet, View } from 'react-native';
import { AppText, Button, Card } from '@/components/ui';
import { space } from '@/theme';

interface Props {
  name: string;
  /** A short line below the name, for example the date. */
  detail?: string;
  text: string;
  /** The first one is filled if there is more than one. */
  actions: { label: string; onPress: () => void }[];
}

/** A routine or an old workout on the first tab. */
export function StartCard({ name, detail, text, actions }: Props) {
  return (
    <Card>
      <AppText style={styles.name}>{name}</AppText>
      {detail ? <AppText variant="small" dim>{detail}</AppText> : null}
      {text ? <AppText variant="small" dim>{text}</AppText> : null}
      <View style={styles.actions}>
        {actions.map(({ label, onPress }, i) => (
          <View key={label} style={styles.action}>
            <Button
              kind={i === 0 && actions.length > 1 ? 'primary' : 'plain'}
              label={label}
              accessibilityLabel={`${label} ${name}`}
              onPress={onPress}
            />
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  name: { fontWeight: '600' },
  actions: { flexDirection: 'row', gap: space.s, marginTop: space.s },
  action: { flex: 1 },
});
