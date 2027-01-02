import { StyleSheet, Text, View } from 'react-native';
import { AppText, Button, Tap } from '@/components/ui';
import { cardRadius, space, useTheme } from '@/theme';

export interface StartItem {
  /** Also the testID of the part that opens it. */
  id: string;
  name: string;
  detail: string;
  onOpen: () => void;
  onStart: () => void;
}

type Props = { items: StartItem[]; /** On the button of each row. */ action: 'Start' | 'Repeat'; hint: string };

/** Routines or old workouts on the first tab, as rows of one card. */
export function StartRows({ items, action, hint }: Props) {
  const theme = useTheme();
  if (items.length === 0) return null;
  return (
    <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
      {items.map(({ id, name, detail, onOpen, onStart }, i) => (
        <View key={id} style={[styles.row, i > 0 && [styles.line, { borderTopColor: theme.border }]]}>
          <Tap
            testID={id}
            onPress={onOpen}
            scale={0.98}
            accessibilityRole="button"
            accessibilityLabel={`${name}, ${detail}`}
            accessibilityHint={hint}
            style={styles.texts}
          >
            <AppText style={styles.name}>{name}</AppText>
            <Text numberOfLines={1} style={[styles.detail, { color: theme.textDim }]}>{detail}</Text>
          </Tap>
          <Button kind="soft" label={action} accessibilityLabel={`${action} ${name}`} onPress={onStart} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: cardRadius, borderWidth: 1, paddingHorizontal: space.l },
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: space.m, paddingVertical: space.s },
  line: { borderTopWidth: StyleSheet.hairlineWidth },
  texts: { flex: 1, minHeight: 48, justifyContent: 'center', gap: 2 },
  name: { fontWeight: '600' },
  detail: { fontSize: 13 },
});
