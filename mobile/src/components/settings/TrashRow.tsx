import { useDbQuery } from '@/appDb';
import { SettingRow } from '@/components/settings/SettingRow';
import { deletedText } from '@/components/settings/settingsTexts';
import { useOpen } from '@/hooks/useOpen';
import { deletedWorkouts } from '@/repo/trashRepo';

/** The way to the deleted workouts. */
export function TrashRow() {
  const open = useOpen();
  const count = useDbQuery((db) => deletedWorkouts(db, Date.now()).length);
  return (
    <SettingRow
      testID="trash-row" icon="trash-outline" title="Recently deleted" detail={deletedText(count)}
      opensPage onPress={() => open('/recently-deleted')}
    />
  );
}
