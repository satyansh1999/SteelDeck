import { useRef, useState } from 'react';
import { announce } from '@/announce';
import { useDbQuery } from '@/appDb';
import { SettingRow } from '@/components/settings/SettingRow';
import { expiryNoticeOn, setExpiryNotice } from '@/expiryNotice';

const REFUSED = 'Allow notifications in the iPhone settings first.';

/** Only on an iPhone with a build that expires. */
export function ExpiryRow() {
  const on = useDbQuery(expiryNoticeOn);
  const [refused, setRefused] = useState(false);
  const running = useRef(false);

  const change = async (value: boolean) => {
    if (running.current) return;
    running.current = true;
    const saved = await setExpiryNotice(value);
    running.current = false;
    setRefused(value && !saved);
    if (value && !saved) announce(REFUSED);
  };

  return (
    <SettingRow
      testID="expiry-notice" icon="notifications-outline" title="Remind me before the app expires"
      detail={refused ? REFUSED : undefined} detailTone="danger"
      toggle={{ value: on, onChange: (value) => void change(value) }}
    />
  );
}
