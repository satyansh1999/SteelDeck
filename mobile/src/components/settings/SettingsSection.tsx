import { Children, Fragment, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui';
import { cardRadius, space, useTheme } from '@/theme';

type Props = {
  title?: string;
  children: ReactNode;
  /** Below the card. */
  note?: ReactNode;
};

/** A title, if there is one, and one card with rows. Each direct child is a row; a missing one (null) gets no line. */
export function SettingsSection({ title, children, note }: Props) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      {title ? <AppText variant="section">{title}</AppText> : null}
      <View style={[styles.card, { backgroundColor: theme.card }]}>
        {Children.toArray(children).map((row, i) => (
          <Fragment key={i}>
            {i > 0 ? <View style={[styles.line, { backgroundColor: theme.border }]} /> : null}
            {row}
          </Fragment>
        ))}
      </View>
      {note}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.s },
  card: { borderRadius: cardRadius, overflow: 'hidden' },
  line: { height: StyleSheet.hairlineWidth, marginHorizontal: space.l },
});
