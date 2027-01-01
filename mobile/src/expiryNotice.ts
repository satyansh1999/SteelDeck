// An app installed with a free Apple account stops after 7 days. This says so one day earlier.
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { BUILD_TIME } from '@/buildInfo';

const SIX_DAYS = 6 * 24 * 60 * 60 * 1000;

/** Call at every start: the same identifier replaces the old notice. Never asks and never throws. */
export async function scheduleExpiryNotice(): Promise<void> {
  if (Platform.OS !== 'ios' || !(BUILD_TIME > 0)) return;
  try {
    const { granted } = await Notifications.getPermissionsAsync();
    const date = BUILD_TIME + SIX_DAYS;
    if (!granted || date <= Date.now()) return;
    await Notifications.scheduleNotificationAsync({
      identifier: 'expiry',
      content: { body: 'The app needs a renewal. Open your Mac on the same Wi-Fi.' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
    });
  } catch {
    // No notice then. The app itself works without it.
  }
}
