import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Alert } from 'react-native';
import { announce } from '@/announce';
import { dataChanged, env, useDbQuery } from '@/appDb';
import { autoBackup, useBackupLive } from '@/autoBackup/autoBackup';
import { syncBackgroundTask } from '@/autoBackup/background';
import { pickFolder } from '@/autoBackup/phoneFolder';
import { readState } from '@/autoBackup/settings';
import { MADE, MAKING, PROBLEM_TEXTS, TURNED_OFF, TURNED_ON } from '@/autoBackup/texts';
import { BUSY_MS } from '@/motion';

const DONE_MS = 4000;

/** For what is not written in a live region: on both systems. */
const say = (text: string) => AccessibilityInfo.announceForAccessibility(text);
const feel = (type: Haptics.NotificationFeedbackType) => { Haptics.notificationAsync(type).catch(() => {}); };

/**
 * What the page shows and does. The backup does not wait for the picture of it: after a tap the page
 * says "Making a backup..." at least BUSY_MS, and keeps showing the problem from before until then.
 */
export function useAutoBackup() {
  const stored = useDbQuery(readState);
  const { running, unstored } = useBackupLive();
  const state = { ...stored, problem: stored.problem ?? unstored };
  const [held, setHeld] = useState(false);
  const [done, setDone] = useState(false);
  const [before, setBefore] = useState({ problem: state.problem, problemAt: state.problemAt });
  const making = running || held;
  // The state is drawn a moment later, too late for a double tap.
  const busy = useRef(false);

  const [wasMaking, setWasMaking] = useState(making);
  if (making !== wasMaking) {
    setWasMaking(making);
    if (making) setDone(false);
    else setDone(state.on && state.problem === null);
  }
  if (!making && (before.problem !== state.problem || before.problemAt !== state.problemAt)) {
    setBefore({ problem: state.problem, problemAt: state.problemAt });
  }

  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(false), DONE_MS);
    return () => clearTimeout(timer);
  }, [done]);

  const tapped = useRef(false);
  const turnedOn = useRef(false);
  const started = useRef(false);
  useEffect(() => {
    if (making) {
      started.current = true;
      say(turnedOn.current ? `${TURNED_ON}. ${MAKING}` : MAKING);
      turnedOn.current = false;
      return;
    }
    if (!started.current) return;
    started.current = false;
    const { on, problem: known } = readState(env.db);
    const problem = known ?? useBackupLive.getState().unstored;
    // The card with the problem is a live region.
    if (on && problem) announce(PROBLEM_TEXTS[problem].text);
    else if (on) say(MADE);
    if (on && tapped.current) feel(problem ? Haptics.NotificationFeedbackType.Error : Haptics.NotificationFeedbackType.Success);
    tapped.current = false;
  }, [making]);

  const hold = async (work: Promise<void>) => {
    tapped.current = true;
    setHeld(true);
    try {
      await Promise.all([work.catch(() => {}), new Promise((end) => { setTimeout(end, BUSY_MS); })]);
    } finally {
      setHeld(false);
    }
  };
  const once = async (work: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    try { await work(); } finally { busy.current = false; }
  };

  const chooseFolder = () => once(async () => {
    let picked;
    try {
      picked = await pickFolder(state.folder);
    } catch {
      Alert.alert("This folder can't be used", 'Choose another one.');
      return;
    }
    if (!picked) return;
    turnedOn.current = !state.on;
    await hold(autoBackup.useFolder(picked));
    await syncBackgroundTask();
  });
  const backUpNow = () => once(() => hold(autoBackup.backUpNow()));
  const turnOff = () => {
    autoBackup.turnOff();
    dataChanged();
    say(TURNED_OFF);
    void syncBackgroundTask();
  };

  return { state, ...(making ? before : { problem: state.problem, problemAt: state.problemAt }), making, done: done && !making, chooseFolder, backUpNow, turnOff };
}
