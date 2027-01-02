import { write } from '@/appDb';
import { ActionSheet } from '@/components/ui';
import { updateSet, type SetType, type WorkoutSet } from '@/repo/workoutRepo';

type Props = {
  set: WorkoutSet;
  sheet: 'type' | 'rpe' | null;
  onClose: () => void;
  onRemove: () => void;
};

/** The two menus of a set: behind its number, and behind a long press on its tick. */
export function SetSheets({ set, sheet, onClose, onRemove }: Props) {
  const setType = (type: SetType) => write((env) => updateSet(env, set.id, { setType: type }));
  const setRpe = (rpe: number | null) => write((env) => updateSet(env, set.id, { rpe }));
  const rpeActions = [6, 7, 8, 9, 10].map((rpe) => ({ label: String(rpe), onPress: () => setRpe(rpe) }));
  return (
    <>
      <ActionSheet
        visible={sheet === 'type'}
        title="Type of set"
        onClose={onClose}
        actions={[
          { label: 'Warm-up', onPress: () => setType('warmup') },
          { label: 'Working set', onPress: () => setType('working') },
          { label: 'Drop set', onPress: () => setType('drop') },
          { label: 'Delete set', onPress: onRemove, danger: true },
        ]}
      />
      <ActionSheet
        visible={sheet === 'rpe'}
        title="How hard was it? (RPE)"
        onClose={onClose}
        actions={set.rpe === null ? rpeActions : [...rpeActions, { label: 'No RPE', onPress: () => setRpe(null) }]}
      />
    </>
  );
}
