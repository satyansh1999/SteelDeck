import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useDbQuery, write } from '@/appDb';
import { listExercises, saveExercise } from '@/repo/exerciseRepo';

// Temporary: shows that reading and writing works. Step 07 replaces this screen.
export default function Index() {
  const count = useDbQuery((db) => listExercises(db).length);
  const add = () => write((env) => saveExercise(env, {
    name: 'Test ' + Date.now(), primaryMuscle: 'core', secondaryMuscles: [], equipment: 'other', tracking: 'duration',
  }));
  return (
    <View style={styles.container}>
      <Text style={styles.count}>{`Exercises: ${count}`}</Text>
      <Pressable style={styles.button} onPress={add} accessibilityRole="button">
        <Text style={styles.label}>Add test exercise</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  count: { fontSize: 26 },
  button: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 24, borderRadius: 12, backgroundColor: '#1F6FEB' },
  label: { color: 'white', fontSize: 16 },
});
