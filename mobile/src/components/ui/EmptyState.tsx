import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { space } from '@/theme';

type Props = {
  title: string;
  text: string;
  action?: { label: string; onPress: () => void };
};

export function EmptyState({ title, text, action }: Props) {
  return (
    <View style={styles.box}>
      <AppText variant="heading" style={styles.center}>{title}</AppText>
      <AppText dim style={styles.center}>{text}</AppText>
      {action ? (
        <View style={styles.action}>
          <Button label={action.label} onPress={action.onPress} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: space.s, paddingVertical: space.xl, paddingHorizontal: space.l },
  center: { textAlign: 'center' },
  action: { marginTop: space.s },
});
