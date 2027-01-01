import { Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { initDatabase } from '@/appDb';

export default function RootLayout() {
  const [error] = useState(() => {
    try { initDatabase(); return null; } catch (e) { return String(e); }
  });
  if (error !== null) {
    return (
      <View style={styles.error}>
        <Text style={styles.title}>Your workouts could not be opened. Do not delete the app.</Text>
        <Text>{error}</Text>
      </View>
    );
  }
  return <Stack />;
}

const styles = StyleSheet.create({
  error: { flex: 1, justifyContent: 'center', padding: 24, gap: 12, backgroundColor: 'white' },
  title: { fontSize: 18, fontWeight: '600' },
});
