import { useState } from 'react';
import { write } from '@/appDb';
import { FREQUENCIES, saveFrequency, saveKeep, type AutoBackupState } from '@/autoBackup/settings';
import { FREQUENCY_NAMES, KEEP_CHOICES } from '@/autoBackup/texts';
import { SettingRow } from '@/components/settings/SettingRow';
import { SettingsSection } from '@/components/settings/SettingsSection';
import { ChoiceSheet } from '@/components/ui';

type Props = { state: AutoBackupState; disabled: boolean; onFolder: () => void };

/** Where, how often and how many. */
export function OptionsSection({ state: { folderName, frequency, keep }, disabled, onFolder }: Props) {
  const [open, setOpen] = useState<'often' | 'keep' | null>(null);
  const close = () => setOpen(null);
  return (
    <>
      <SettingsSection title="Options">
        <SettingRow
          testID="auto-backup-folder" icon="folder-open-outline" title="Folder" detail={folderName || 'Chosen'}
          onPress={onFolder} disabled={disabled}
        />
        <SettingRow
          testID="auto-backup-often" icon="calendar-outline" title="How often" detail={FREQUENCY_NAMES[frequency]}
          onPress={() => setOpen('often')} disabled={disabled}
        />
        <SettingRow
          testID="auto-backup-keep" icon="copy-outline" title="Files to keep" detail={String(keep)}
          onPress={() => setOpen('keep')} disabled={disabled}
        />
      </SettingsSection>
      <ChoiceSheet
        visible={open === 'often'} title="How often" onClose={close}
        options={FREQUENCIES.map((key) => ({ key, label: FREQUENCY_NAMES[key], testID: `often-${key}` }))}
        value={frequency} onChoose={(key) => { if (key !== frequency) write((env) => saveFrequency(env.db, key)); }}
      />
      <ChoiceSheet
        visible={open === 'keep'} title="Files to keep" hint="Older files are deleted after the next backup." onClose={close}
        options={KEEP_CHOICES.map((n) => ({ key: String(n), label: String(n), testID: `keep-${n}` }))}
        value={String(keep)} onChoose={(key) => { if (Number(key) !== keep) write((env) => saveKeep(env.db, Number(key))); }}
      />
    </>
  );
}
