import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { lastDoneText, nextUp } from '@/analytics/nextUp';
import { env, useDbQuery, write } from '@/appDb';
import { NextUpCard } from '@/components/home/NextUpCard';
import { StartRows } from '@/components/home/StartRows';
import { WeekCard } from '@/components/home/WeekCard';
import { BackupPrompt } from '@/components/settings/BackupPrompt';
import { StartActiveCard } from '@/components/StartActiveCard';
import { AppText, Button, EmptyState, Screen } from '@/components/ui';
import type { Env } from '@/db/rows';
import { shortDay } from '@/format/date';
import { localDateOf } from '@/format/format';
import { useFocusedQuery } from '@/hooks/useFocusedQuery';
import { useToday } from '@/hooks/useToday';
import { useUnit } from '@/hooks/useUnit';
import { listWorkouts } from '@/repo/historyRepo';
import { routinesLastDone } from '@/repo/nextUpRepo';
import { listRoutines, repeatWorkout, startFromRoutine, type Routine } from '@/repo/routineRepo';
import { readThisWeek } from '@/repo/thisWeek';
import { activeWorkoutId, getWorkout, startWorkout } from '@/repo/workoutRepo';
import { space } from '@/theme';

/** With more routines than this, only the first FEW show until "All ... routines". */
const MANY = 6;
const FEW = 5;

const names = (routine: Routine) => routine.exercises.map((e) => e.name).join(', ');

export default function WorkoutScreen() {
  const today = useToday();
  const unit = useUnit();
  const active = useDbQuery((db) => {
    const id = activeWorkoutId(db);
    return id === null ? null : getWorkout(db, id);
  });
  const routines = useDbQuery(listRoutines);
  const lastDone = useFocusedQuery(routinesLastDone);
  const lastWorkouts = useFocusedQuery((db) => listWorkouts(db, { limit: 3 }));
  // Read when the screen is seen, so that the number rolls in front of the user after a workout.
  const week = useFocusedQuery((db) => readThisWeek(db, today), [today]);
  const [all, setAll] = useState(false);

  // True from a tap that leaves this screen until it is back, so that a double tap opens only one.
  const busy = useRef(false);
  useFocusEffect(useCallback(() => { busy.current = false; }, []));

  const openWorkout = (id: string) => {
    busy.current = true;
    router.push({ pathname: '/workout/[id]', params: { id } });
  };

  const openRoutine = (id?: string) => {
    if (busy.current) return;
    busy.current = true;
    router.push({ pathname: '/routine/edit', params: id ? { id } : {} });
  };

  const askAboutOpenWorkout = () => {
    const release = () => { busy.current = false; };
    busy.current = true;
    Alert.alert('A workout is still open.', undefined, [
      { text: 'Cancel', style: 'cancel', onPress: release },
      {
        text: 'Open it',
        onPress: () => {
          const id = activeWorkoutId(env.db);
          if (id) openWorkout(id);
          else release();
        },
      },
    ], { cancelable: true, onDismiss: release });
  };

  const start = (create: (env: Env, localDate: string) => string) => {
    if (busy.current) return;
    let id: string;
    try {
      id = write((e) => create(e, localDateOf(Date.now())));
    } catch (e) {
      if (!(e instanceof Error) || e.message !== 'WORKOUT_ACTIVE') throw e;
      askAboutOpenWorkout();
      return;
    }
    openWorkout(id);
  };
  const startEmpty = () => start((e, localDate) => startWorkout(e, { name: '', localDate }));
  const startRoutine = (id: string) => start((e, localDate) => startFromRoutine(e, id, localDate));

  const next = active ? null : nextUp(routines, lastDone);
  const others = routines.filter((r) => r !== next);
  const shown = all || others.length <= MANY ? others : others.slice(0, FEW);
  const doneText = (r: Routine) => lastDoneText(lastDone.get(r.id)?.localDate, today);

  // The very first start: one message in place of three empty parts.
  if (!active && routines.length === 0 && lastWorkouts.length === 0) {
    return (
      <Screen scroll>
        <EmptyState
          testID="empty-workout"
          icon="barbell-outline"
          title="Ready for your first workout"
          text="Start one and add exercises as you go. Or make a routine first, a list of exercises that you can start with one tap."
          action={{ label: 'Start empty workout', onPress: startEmpty }}
          other={{ label: 'New routine', kind: 'plain', onPress: () => openRoutine() }}
        />
      </Screen>
    );
  }

  return (
    <Screen scroll>
      {active ? (
        <StartActiveCard
          key={active.id}
          name={active.name}
          startedAt={active.startedAt}
          onContinue={() => { if (!busy.current) openWorkout(active.id); }}
        />
      ) : null}
      {week ? <WeekCard week={week} unit={unit} /> : null}
      {next ? (
        <NextUpCard
          id={next.id}
          name={next.name}
          lastDone={doneText(next)}
          exercises={names(next)}
          onOpen={() => openRoutine(next.id)}
          onStart={() => startRoutine(next.id)}
        />
      ) : null}
      {active ? null : (
        <Button
          kind={next ? 'plain' : 'primary'}
          label="Start empty workout"
          onPress={startEmpty}
        />
      )}
      {active ? null : <BackupPrompt />}

      <View style={styles.section}>
        <AppText variant="section">Routines</AppText>
        {routines.length === 0 ? (
          <AppText dim>A routine is a list of exercises that you can start with one tap.</AppText>
        ) : null}
        <StartRows
          action="Start"
          hint="Opens the routine"
          items={shown.map((r) => ({
            id: `routine-${r.id}`, name: r.name, detail: `${doneText(r)} · ${names(r)}`,
            onOpen: () => openRoutine(r.id), onStart: () => startRoutine(r.id),
          }))}
        />
        {shown.length < others.length ? (
          <Button kind="plain" label={`All ${routines.length} routines`} onPress={() => setAll(true)} />
        ) : null}
        <Button kind="plain" label="New routine" onPress={() => openRoutine()} />
      </View>

      <View style={styles.section}>
        <AppText variant="section">Last workouts</AppText>
        {lastWorkouts.length === 0 ? <AppText dim>Your finished workouts appear here.</AppText> : null}
        <StartRows
          action="Repeat"
          hint="Opens the workout"
          items={lastWorkouts.map((w) => ({
            id: `workout-${w.id}`, name: w.name, detail: [shortDay(w.localDate), w.exercises.join(', ')].filter(Boolean).join(' · '),
            onOpen: () => { if (!busy.current) openWorkout(w.id); },
            onStart: () => start((e, localDate) => repeatWorkout(e, w.id, localDate)),
          }))}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.s, marginTop: space.m },
});
