import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { initDatabase } from '@/appDb';
import { startAutoBackup } from '@/autoBackup/start';
import { UndoBar } from '@/components/UndoBar';
import { scheduleExpiryNotice } from '@/expiryNotice';
import { loadTheme, space, useShade, useTheme } from '@/theme';

/** From the list of a workout, which is a modal, the form opens as a modal above it. */
function editOptions({ route }: { route: { params?: object } }): { title: string; presentation: 'modal' | 'card' } {
  const fromModal = route.params !== undefined && 'fromModal' in route.params;
  return { title: 'Exercise', presentation: fromModal ? 'modal' : 'card' };
}

export default function RootLayout() {
  const [error] = useState(() => {
    try { initDatabase(); loadTheme(); return null; } catch (e) { return String(e); }
  });
  const theme = useTheme();
  const dark = useShade() === 'dark';
  const navigationTheme = useMemo(() => {
    const base = dark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        // Header, page and tab bar are one surface.
        primary: theme.accent, background: theme.background, card: theme.background,
        text: theme.text, border: theme.border, notification: theme.danger,
      },
    };
  }, [dark, theme]);

  // The window behind the screens: without this it flashes white in dark mode.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(theme.background).catch(() => {});
  }, [theme.background]);

  useEffect(() => { void scheduleExpiryNotice(); }, []);
  useEffect(() => (error === null ? startAutoBackup() : undefined), [error]);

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
    <GestureHandlerRootView style={styles.fill}>
      <ThemeProvider value={navigationTheme}>
        <StatusBar style={dark ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerShadowVisible: false,
            headerTitleAlign: 'left',
            headerTitleStyle: styles.header,
            // iOS 26 makes the top bar see-through unless told not to, and the screen then slides under it.
            headerTransparent: false,
            // iOS: only the arrow. Without it the button shows the name of the screen below, "(tabs)".
            headerBackButtonDisplayMode: 'minimal',
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="exercise/[id]" options={{ title: 'Exercise' }} />
          <Stack.Screen name="exercise/edit" options={editOptions} />
          <Stack.Screen name="workout/[id]" options={{ title: 'Workout' }} />
          <Stack.Screen name="workout/add-exercise" options={{ title: 'Add exercise', presentation: 'modal' }} />
          <Stack.Screen name="workout/summary" options={{ title: 'Summary' }} />
          <Stack.Screen name="workouts" options={{ title: 'Workouts' }} />
          <Stack.Screen name="settings" options={{ title: 'Settings' }} />
          <Stack.Screen name="recently-deleted" options={{ title: 'Recently deleted' }} />
          <Stack.Screen name="customise-progress" options={{ title: 'Customise Progress' }} />
          <Stack.Screen name="auto-backup" options={{ title: 'Automatic backup' }} />
          <Stack.Screen name="routine/edit" options={{ title: 'Routine' }} />
          <Stack.Screen name="chart-test" options={{ title: 'Chart test' }} />
        </Stack>
        <UndoBar />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  error: { flex: 1, justifyContent: 'center', padding: space.xl, gap: space.m },
  header: { fontSize: 22, fontWeight: '600' },
  title: { fontSize: 18, fontWeight: '600' },
});
