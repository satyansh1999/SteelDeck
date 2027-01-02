// An app installed with a free Apple account stops after 7 days. This says so one day earlier, if the
// switch in the settings is on.
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { env, write } from '@/appDb';
import { BUILD_TIME } from '@/buildInfo';
import type { Db } from '@/db/db';
import { getSetting, setSetting } from '@/db/rows';

const KEY = 'expiry_notice';
const ID = 'expiry';
const SIX_DAYS = 6 * 24 * 60 * 60 * 1000;

/** Only this app expires. Everywhere else there is no switch and no question for the permission. */
export const EXPIRES = Platform.OS === 'ios' && BUILD_TIME > 0;

export const expiryNoticeOn = (db: Db): boolean => getSetting(db, KEY) === '1';

/** Call at every start: the same identifier replaces the old notice. Never asks and never throws. */
export async function scheduleExpiryNotice(): Promise<void> {
  if (!EXPIRES) return;
  try {
    const { granted } = await Notifications.getPermissionsAsync();
    const date = BUILD_TIME + SIX_DAYS;
    if (!granted || !expiryNoticeOn(env.db) || date <= Date.now()) return;
    await Notifications.scheduleNotificationAsync({
      identifier: ID,
      content: { body: 'The app needs a renewal. Open your Mac on the same Wi-Fi.' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
    });
  } catch {
    // No notice then. The app itself works without it.
  }
}

/** The switch. Switching on asks for the permission. Returns false if it was refused: then it stays off. */
export async function setExpiryNotice(on: boolean): Promise<boolean> {
  if (!EXPIRES) return false;
  try {
    if (on && !(await Notifications.requestPermissionsAsync()).granted) return false;
    write((e) => setSetting(e.db, KEY, on ? '1' : ''));
    if (on) await scheduleExpiryNotice();
    else await Notifications.cancelScheduledNotificationAsync(ID);
    return true;
  } catch {
    return false;
  }
}
