import { useDbQuery } from '@/appDb';
import { readState } from '@/autoBackup/settings';
import { rowText } from '@/autoBackup/texts';
import { SettingRow } from '@/components/settings/SettingRow';
import { useOpen } from '@/hooks/useOpen';

/** The way to the automatic backup. Says here already when it does not work. */
export function AutoBackupRow({ now }: { now: number }) {
  const open = useOpen();
  const state = useDbQuery(readState);
  return (
    <SettingRow
      testID="auto-backup" icon="sync-outline" title="Automatic backup"
      detail={rowText(state, now)} detailTone={state.on && state.problem ? 'danger' : 'dim'} detailTestID="auto-backup-status"
      opensPage onPress={() => open('/auto-backup')}
    />
  );
}
