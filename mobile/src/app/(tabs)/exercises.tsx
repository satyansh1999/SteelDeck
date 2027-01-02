import { useRouter } from 'expo-router';
import { ExerciseList } from '@/components/ExerciseList';
import { Button, Screen } from '@/components/ui';

export default function ExercisesScreen() {
  const router = useRouter();
  return (
    <Screen footer={<Button label="New exercise" onPress={() => router.push({ pathname: '/exercise/edit' })} />}>
      <ExerciseList
        includeArchived
        onSelect={(exercise) => router.push({ pathname: '/exercise/[id]', params: { id: exercise.id } })}
      />
    </Screen>
  );
}
