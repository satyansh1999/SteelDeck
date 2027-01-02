import type { ReactNode } from 'react';
import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';
import { useTheme } from '@/theme';

type Props = {
  /** section: the small title above a card. heading: the title in a card. */
  variant?: 'title' | 'heading' | 'section' | 'body' | 'small';
  dim?: boolean;
  children: ReactNode;
  /** For places of a fixed height, such as the header. */
  maxFontSizeMultiplier?: number;
  style?: StyleProp<TextStyle>;
};

export function AppText({ variant = 'body', dim = false, children, style, maxFontSizeMultiplier }: Props) {
  const theme = useTheme();
  const isHeader = variant === 'title' || variant === 'heading' || variant === 'section';
  const color = variant === 'section' ? theme.accent : dim ? theme.textDim : theme.text;
  return (
    <Text
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      accessibilityRole={isHeader ? 'header' : undefined}
      style={[styles[variant], { color }, style]}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 26, fontWeight: '600' },
  heading: { fontSize: 16, fontWeight: '600' },
  section: { fontSize: 14, fontWeight: '600' },
  body: { fontSize: 16 },
  small: { fontSize: 13 },
});
