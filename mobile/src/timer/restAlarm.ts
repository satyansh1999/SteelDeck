// The notification that rings at the end of a rest. No function here throws or rejects:
// without permission the timer still works on screen.
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const ID = 'rest';
const CHANNEL = 'rest';

/** When the alarm should ring. Null: no alarm. */
let wantedAt: number | null = null;
let queue: Promise<void> = Promise.resolve();
let prepared: Promise<void> | null = null;

/** The handler and the channel, once per run of the app. Asks the user nothing. */
function prepare(): Promise<void> {
  prepared ??= createChannel().catch((error: unknown) => {
    prepared = null; // try again next time
    throw error;
  });
  return prepared;
}

async function createChannel(): Promise<void> {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Rest timer',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
}

async function applyWanted(): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(ID);
    if (wantedAt === null) return;
    await prepare();
    // Read again: the rest may have changed in the meantime.
    const endsAt = wantedAt;
    if (endsAt === null || endsAt <= Date.now()) return;
    await Notifications.scheduleNotificationAsync({
      identifier: ID,
      content: { title: 'Rest is over', sound: true },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: endsAt,
        channelId: CHANNEL,
        // The default delivery can come minutes late on some phones when they are locked.
        delivery: 'alarmClock',
      },
    });
  } catch {
    // No alarm then. The bar still shows the time.
  }
}

// One after the other, and each run uses the newest wantedAt. So the last call always wins.
function setWanted(endsAt: number | null): Promise<void> {
  wantedAt = endsAt;
  queue = queue.then(applyWanted);
  return queue;
}

/** Asks for the permission. True when the user was asked, whatever the answer. */
export async function setupAlarm(): Promise<boolean> {
  try {
    await prepare();
    await Notifications.requestPermissionsAsync();
    return true;
  } catch {
    return false;
  }
}

/** Replaces the alarm that was there before. */
export function scheduleAlarm(endsAt: number): Promise<void> {
  return setWanted(endsAt);
}

export function cancelAlarm(): Promise<void> {
  return setWanted(null);
}
