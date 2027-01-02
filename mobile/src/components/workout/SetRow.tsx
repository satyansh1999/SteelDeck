import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { AccessibilityInfo, Alert, Keyboard, Platform, Pressable, StyleSheet, Text, View, type HostInstance } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { write } from '@/appDb';
import { SwipeToDelete } from '@/components/SwipeToDelete';
import { columns } from '@/components/workout/SetColumns';
import { useSetDrafts } from '@/components/workout/SetDrafts';
import { SetInput } from '@/components/workout/SetInput';
import { SetSheets } from '@/components/workout/SetSheets';
import { SetTick } from '@/components/workout/SetTick';
import type { Tracking } from '@/data/muscles';
import { saveRow, type Env } from '@/db/rows';
import { formatDuration, fromKg, type Unit } from '@/format/format';
import { APPEAR_MS } from '@/motion';
import type { PreviousSet } from '@/repo/statsRepo';
import { setCompleted, spokenSet, updateSet, type WorkoutSet } from '@/repo/workoutRepo';
import { radius, space, useTheme } from '@/theme';

export type SetRowHandle = {
  /** Saves what is typed but not saved yet, inside the `write` of the caller. */
  saveInto: (env: Env) => void;
  /** Forgets what is typed but not saved yet. */
  clear: () => void;
  /** The button with the number, for the focus of a screen reader. */
  number: () => HostInstance | null;
};

type Props = {
  set: WorkoutSet;
  label: string;
  tracking: Tracking;
  previous?: PreviousSet;
  unit: Unit;
  /** Removes this set, with "Undo". */
  onRemove: () => void;
  /** The time that a tick stores. Left out: now. */
  completedAt?: number;
  /** Start of the testIDs, for example "e1-s1". */
  testID: string;
  /** Keeps room for the RPE, if any set of the exercise has one. */
  showRpe?: boolean;
  /** This set broke a record. */
  record?: boolean;
  /** Whether the set would be a record with these values. Left out in an old workout: then no tick celebrates. */
  wouldBeRecord?: (set: WorkoutSet) => boolean;
  ref?: Ref<SetRowHandle>;
};

function previousText(previous: PreviousSet | undefined, tracking: Tracking, unit: Unit): string | null {
  if (!previous) return null;
  if (tracking === 'duration') return previous.durationS ? formatDuration(previous.durationS) : null;
  if (!previous.reps) return null;
  return previous.weightKg === null ? `${previous.reps} reps` : `${fromKg(previous.weightKg, unit)} × ${previous.reps}`;
}

export function SetRow({
  set, label, tracking, previous, unit, onRemove, completedAt, testID, showRpe = false, record = false, wouldBeRecord, ref,
}: Props) {
  const theme = useTheme();
  const [sheet, setSheet] = useState<'type' | 'rpe' | null>(null);
  const drafts = useSetDrafts(set, tracking, unit);
  const done = set.completedAt !== null;
  const last = previousText(previous, tracking, unit);
  const number = useRef<HostInstance>(null);
  // The row is not one element for a screen reader, so its first and its last button have the action.
  const actions = [{ name: 'remove', label: `Remove ${spokenSet(set.setType, label)}` }];

  const saveInto = (env: Env) => {
    const changes = drafts.patch();
    if (Object.keys(changes).length > 0) updateSet(env, set.id, changes);
    drafts.clear();
  };
  useImperativeHandle(ref, () => ({ saveInto, clear: drafts.clear, number: () => number.current }));

  // Read out once when the trophy appears, not when the screen opens with it.
  const hadRecord = useRef(record);
  useEffect(() => {
    if (record && !hadRecord.current) AccessibilityInfo.announceForAccessibility('New record');
    hadRecord.current = record;
  }, [record]);

  const toggle = (): boolean => {
    // Cleared reps must reach setCompleted, so that it can refuse them.
    const changes = drafts.patch(false);
    const celebrate = !done && wouldBeRecord?.({ ...set, ...changes, completedAt: Date.now() });
    try {
      write((env) => {
        if (Object.keys(changes).length > 0) updateSet(env, set.id, changes);
        setCompleted(env, set.id, !done);
        // In an old workout the set was done back then. The charts sort by this time.
        if (!done && completedAt !== undefined) saveRow(env, 'workout_sets', { id: set.id, completed_at: completedAt });
      });
    } catch (e) {
      // Nothing was written. The typed text stays in the fields.
      const empty = e instanceof Error && e.message === 'SET_EMPTY';
      Alert.alert(!empty ? 'The set could not be saved' : tracking === 'duration' ? 'Enter seconds first' : 'Enter reps first');
      return false;
    }
    drafts.clear();
    if (done) return false;
    Keyboard.dismiss();
    const felt = celebrate
      ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    felt.catch(() => {});
    return true;
  };

  const copyPrevious = () => {
    if (!previous) return;
    drafts.clear();
    write((env) => updateSet(env, set.id, tracking === 'duration'
      ? { durationS: previous.durationS }
      : { weightKg: previous.weightKg, reps: previous.reps }));
  };

  // Android has no "numbers-and-punctuation"; its numeric keyboard has a minus.
  const signedKeyboard = Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'numeric';

  return (
    <>
      <SwipeToDelete label="Remove" radius={radius} inset={space.xs} onDelete={onRemove} style={styles.swipe} testID={testID}>
        <View style={[columns.row, styles.row, { backgroundColor: done ? theme.successSoft : theme.card }]}>
          <Pressable
            ref={number}
            onPress={() => setSheet('type')}
            testID={`${testID}-type`}
            accessibilityRole="button"
            accessibilityLabel={record ? `Set ${label}, new record` : undefined}
            accessibilityHint="Changes the type of the set or deletes it"
            accessibilityActions={actions}
            onAccessibilityAction={onRemove}
            hitSlop={{ left: 8, right: 2 }}
            style={({ pressed }) => [columns.type, styles.cell, pressed && styles.pressed]}
          >
            <Text maxFontSizeMultiplier={1.2} style={[styles.type, { color: theme.text }]}>{label}</Text>
            {record ? (
              <Animated.View entering={FadeIn.duration(APPEAR_MS)} testID={`${testID}-record`} accessibilityLabel="New record" style={styles.trophy}>
                <Ionicons name="trophy" size={14} color={theme.ember} />
              </Animated.View>
            ) : null}
          </Pressable>
          <Pressable
            onPress={copyPrevious}
            disabled={last === null}
            testID={`${testID}-previous`}
            accessibilityRole="button"
            accessibilityHint="Copies the values of last time"
            style={({ pressed }) => [columns.previous, styles.cell, pressed && styles.pressed]}
          >
            <Text
              maxFontSizeMultiplier={1.2}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              style={[styles.previous, { color: theme.textDim }]}
            >
              {last ?? '–'}
            </Text>
          </Pressable>
          {tracking === 'duration' ? (
            <SetInput
              value={drafts.text('seconds')}
              onChangeText={(text) => drafts.change('seconds', text)}
              onBlur={() => drafts.save('seconds')}
              label="Seconds"
              keyboardType="number-pad"
              testID={`${testID}-seconds`}
              style={columns.seconds}
            />
          ) : (
            <>
              <SetInput
                value={drafts.text('weight')}
                onChangeText={(text) => drafts.change('weight', text)}
                onBlur={() => drafts.save('weight')}
                label={`Weight in ${unit}`}
                keyboardType={tracking === 'bodyweight_reps' ? signedKeyboard : 'decimal-pad'}
                placeholder={tracking === 'bodyweight_reps' ? '+0' : undefined}
                testID={`${testID}-weight`}
                style={columns.weight}
              />
              <SetInput
                value={drafts.text('reps')}
                onChangeText={(text) => drafts.change('reps', text)}
                onBlur={() => drafts.save('reps')}
                label="Reps"
                keyboardType="number-pad"
                testID={`${testID}-reps`}
                style={columns.reps}
              />
            </>
          )}
          {showRpe || set.rpe !== null ? (
            <Text maxFontSizeMultiplier={1} numberOfLines={1} style={[columns.rpe, styles.rpe, { color: theme.textDim }]}>
              {set.rpe === null ? '' : `@${set.rpe}`}
            </Text>
          ) : null}
          <SetTick
            done={done}
            record={record}
            onPress={toggle}
            onLongPress={() => setSheet('rpe')}
            actions={actions}
            onAction={onRemove}
            testID={`${testID}-tick`}
          />
        </View>
      </SwipeToDelete>
      <SetSheets set={set} sheet={sheet} onClose={() => setSheet(null)} onRemove={onRemove} />
    </>
  );
}

const styles = StyleSheet.create({
  // 4 wider on both sides than the row: what is outside gets no touches, and the button with the number has some there.
  swipe: { marginHorizontal: -space.m },
  row: { minHeight: 56, borderRadius: radius, marginHorizontal: space.xs },
  cell: { height: 48, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.5 },
  type: { fontSize: 16, fontWeight: '600' },
  trophy: { marginTop: 2 },
  previous: { fontSize: 13, textAlign: 'center' },
  rpe: { fontSize: 12, textAlign: 'center' },
});
