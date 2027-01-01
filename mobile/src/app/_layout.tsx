import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, useColorScheme, View } from 'react-native';
import { initDatabase } from '@/appDb';
import { space, useTheme } from '@/theme';

export default function RootLayout() {
  const [error] = useState(() => {
    try { initDatabase(); return null; } catch (e) { return String(e); }
  });
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const navigationTheme = useMemo(() => {
    const base = dark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        primary: theme.accent, background: theme.background, card: theme.card,
        text: theme.text, border: theme.border, notification: theme.danger,
      },
    };
  }, [dark, theme]);

  // The window behind the screens: without this it flashes white in dark mode.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(theme.background).catch(() => {});
  }, [theme.background]);

  if (error !== null) {
    return (
      <View style={[styles.error, { backgroundColor: theme.background }]}>
        <StatusBar style={dark ? 'light' : 'dark'} />
        <Text style={[styles.title, { color: theme.text }]}>Your workouts could not be opened. Do not delete the app.</Text>
        <Text style={{ color: theme.text }}>{error}</Text>
      </View>
    );
  }
  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="exercise/[id]" options={{ title: 'Exercise' }} />
        <Stack.Screen name="exercise/edit" options={{ title: 'Exercise' }} />
      </Stack>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  error: { flex: 1, justifyContent: 'center', padding: space.xl, gap: space.m },
  title: { fontSize: 18, fontWeight: '600' },
});
