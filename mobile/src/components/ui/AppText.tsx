import type { ReactNode } from 'react';
import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';
import { useTheme } from '@/theme';

type Props = {
  variant?: 'title' | 'heading' | 'body' | 'small';
  dim?: boolean;
  children: ReactNode;
  style?: StyleProp<TextStyle>;
};

export function AppText({ variant = 'body', dim = false, children, style }: Props) {
  const theme = useTheme();
  const isHeader = variant === 'title' || variant === 'heading';
  return (
    <Text
      accessibilityRole={isHeader ? 'header' : undefined}
      style={[styles[variant], { color: dim ? theme.textDim : theme.text }, style]}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 26, fontWeight: '600' },
  heading: { fontSize: 18, fontWeight: '600' },
  body: { fontSize: 16 },
  small: { fontSize: 13 },
});
