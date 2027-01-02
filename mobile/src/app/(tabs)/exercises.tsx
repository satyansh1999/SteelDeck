import { ExerciseList } from '@/components/ExerciseList';
import { Button, Fab, Screen, useFabScroll } from '@/components/ui';
import { useOpen } from '@/hooks/useOpen';
import { useScreenReader } from '@/hooks/useScreenReader';

export default function ExercisesScreen() {
  const open = useOpen();
  const scroll = useFabScroll();
  const reader = useScreenReader();
  const create = () => open('/exercise/edit');
  return (
    <Screen fab={reader ? null : <Fab testID="new-exercise" icon="add" label="New exercise" onPress={create} scroll={scroll} />}>
      <ExerciseList
        includeArchived
        fabScroll={scroll}
        // Read after the whole list, a floating button is hard to find. So it stands above the list then.
        between={reader ? <Button testID="new-exercise" label="New exercise" onPress={create} /> : null}
        onSelect={(exercise) => open({ pathname: '/exercise/[id]', params: { id: exercise.id } })}
      />
    </Screen>
  );
}
