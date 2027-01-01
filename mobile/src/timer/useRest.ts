import { create } from 'zustand';
import { env } from '../appDb.ts';
import { getSetting, setSetting } from '../db/rows.ts';
import { cancelAlarm, scheduleAlarm, setupAlarm } from './restAlarm.ts';
import { addRest, readRest, startRest, stopRest, type Rest } from './restTimer.ts';

const ASKED = 'rest_permission_asked';
let asking = false;

interface RestStore {
  rest: Rest | null;
  /** Reads the stored rest again. Never cancels an alarm, because it may be about to ring. */
  load(): void;
  /** 0 or less starts nothing. The first start ever asks for the notification permission. */
  start(seconds: number): void;
  add(seconds: number): void;
  stop(): void;
}

// The rest is not written with `write`: a running timer must not make all screens read again.
export const useRest = create<RestStore>()((set, get) => ({
  rest: null,
  load: () => {
    const before = get().rest;
    const rest = readRest(env.db, env.now());
    set({ rest });
    // After a restart of the app. Android forgets alarms when the app was force stopped.
    if (rest && rest.endsAt !== before?.endsAt) void scheduleAlarm(rest.endsAt);
  },
  start: (seconds) => {
    if (!(seconds > 0)) return;
    const rest = startRest(env.db, env.now(), seconds);
    set({ rest });
    void scheduleAlarm(rest.endsAt);
    void askOnce();
  },
  add: (seconds) => {
    const rest = addRest(env.db, env.now(), seconds);
    set({ rest });
    void (rest ? scheduleAlarm(rest.endsAt) : cancelAlarm());
  },
  stop: () => {
    stopRest(env.db);
    set({ rest: null });
    void cancelAlarm();
  },
}));

async function askOnce(): Promise<void> {
  if (asking || getSetting(env.db, ASKED)) return;
  asking = true;
  const asked = await setupAlarm();
  asking = false;
  if (!asked) return;
  setSetting(env.db, ASKED, '1');
  // iOS refuses an alarm without permission, so schedule the running rest again.
  const rest = readRest(env.db, env.now());
  if (rest) void scheduleAlarm(rest.endsAt);
}
