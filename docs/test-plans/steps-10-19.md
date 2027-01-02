# Test plan, steps 10 to 19: workout, rest timer, routines

One plan for the ten steps, written before their code, from the step files and the rules in
`Ironbook-plan/AGENTS.md`.

Run: `node --test verify/step10-19.test.mjs`, then with the debug app installed and Metro
running: `node --test verify/step10-19.device.mjs`.

## Static
| # | Check | Pass when |
|---|---|---|
| S.1 | Files | every file that the steps create exists; the "Add bench press" button of step 11 is gone |
| S.2 | Rules | as 6.3: no fixed colours, no `any`, no `@ts-ignore`, no `expo-sqlite`, no own SQL writes, no `fetch`, files under 250 lines; `src/timer/restTimer.ts` imports no React or Expo |
| S.3 | Unit tests | `restTimer.test.ts` and `routineFromWorkout.test.ts` moved up unchanged: 63 tests, only the known failure |
| S.4 | Core | the copied files are unchanged, except `routineRepo.ts`, which only gained `routineFromWorkout` at the end |
| S.5 | Packages | none added since step 09 |

## On the emulator
| # | Check | Pass when |
|---|---|---|
| 10.1 | Start | "Start empty workout" opens a workout called "Workout" with a running time |
| 10.2 | Continue | back on the first tab: the card with the name, "Started ... ago" and "Continue", and no "Start empty workout" |
| 10.3 | Kept | the same after closing the app completely; the time went on, it did not start again |
| 10.4 | Not found | an unknown workout id shows "Workout not found" |
| 11.1 | Sets | "Add set" adds a row that copies the one before; all are there after a restart |
| 12.1 | Tick while typing | type 62,5 in weight and 8 in reps, tick without leaving the field: 62.5 kg and 8 on disk, ticked |
| 12.2 | Empty | clear the reps and tick: "Enter reps first", not ticked |
| 12.3 | Not a number | "abc" or "1.2.3" shows the old value again; reps stay whole numbers of 0 or more |
| 12.4 | Pounds | with setting `unit = lb`, 135 is stored as 61.23 kg and still shows 135 after a restart |
| 12.5 | Bodyweight | Pull-up accepts -20; Plank has one field in seconds |
| 12.6 | Types | warm-up shows "W", drop set "D", only working sets are numbered; "Delete set" marks the row as deleted |
| 12.7 | Previous | the n-th row shows the n-th set of last time, and a tap copies it |
| 12.8 | RPE | long press on the tick, choose 8: the row shows "@8" and 8 is on disk |
| 12.9 | Untick | a second tap on the tick unticks the set |
| 13.1 | Add | three exercises can be added; one done before comes with as many sets as last time, a new one with one set |
| 13.2 | New exercise | "New exercise" in the picker opens the form, and saving returns to the picker |
| 13.3 | Archived | archived exercises are not in the picker |
| 14.1 | Move | the last exercise can be moved to the top, and the order is kept after a restart |
| 14.2 | Note | a note is saved on blur and always visible |
| 14.3 | Remove | with ticked sets it asks first and names the number of sets; Cancel keeps it; without ticked sets it goes at once |
| 14.4 | History | "Exercise history" opens the exercise |
| 15.1 | Name | the new name is saved on blur; an empty one becomes "Workout" |
| 15.2 | Finish | open sets: it asks and names their number; "Keep going" keeps them, "Finish" removes them and opens the summary |
| 15.3 | Empty | no ticked set: "Tick at least one set, or discard the workout." |
| 15.4 | Summary | name, duration, sets, volume without warm-ups, best set per exercise; the note is saved; Back does not return to the open workout; "Done" goes to the first tab |
| 15.5 | Discard | (since 2.2 in the menu at the top) asks first; then the first tab offers a new start, and nothing was erased from the database |
| 17.1 | Start | ticking a set shows the rest bar with the time of the exercise, else `rest_default`, else 120 s |
| 17.2 | Buttons | +15 and -15 change the time, "Skip" removes the bar |
| 17.3 | Kept | after closing the app completely the bar shows the right time |
| 17.4 | Alarm | the alarm is scheduled for the end; +15 moves it; Skip, Finish and Discard cancel it; it fires with the screen off |
| 17.5 | End | at 0 the bar disappears by itself |
| 17.6 | Permission | asked when the first set ever is ticked, not at the start. Without it the timer still works |
| 17.7 | Screen | stays on while the workout screen is open, and not on other tabs. On the release APK (`verify/screen-on.release.mjs`): a debug app of Expo always keeps the screen on |
| 18.1 | Create | "Push" with three exercises, new order, saved: opened again, the order is right |
| 18.2 | Errors | "Enter a name", "Add at least one exercise", and "from" larger than "to" is refused |
| 18.3 | Limits | sets stay between 1 and 10; an empty rest means the default |
| 18.4 | Delete | asks first; old workouts stay |
| 18.5 | Nothing by accident | leaving without "Save" changes nothing |
| 19.1 | Start | "Start" on "Push" opens a workout with all sets and last time's values |
| 19.2 | Repeat | "Last workouts" shows at most three, newest first; "Repeat" starts the same exercises |
| 19.3 | Active | with an open workout: "A workout is still open." with "Open it" and "Cancel" |
| 19.4 | Save as routine | the summary's button creates a routine with the right number of sets |
| E.1 | Errors | no crash or JavaScript error in logcat during all of this |

Looked at, light and dark: first tab (empty, open workout, routines), workout with ticked sets and
the rest bar, action sheet, picker, summary, routine form. Same criteria as steps 06 to 09.

Only on a real phone: the vibration, and the sound with the phone locked in a pocket.

## Interfaces between the parts
The parts are written at the same time. These names are binding.
```ts
// src/hooks/useUnit.ts
export function useUnit(): Unit;
// src/components/ui/ActionSheet.tsx, also exported by ui/index.ts
export function ActionSheet(props: { visible: boolean; title: string; actions: { label: string; onPress: () => void; danger?: boolean }[]; onClose: () => void }): ReactNode; // closes itself, then calls onPress
// src/components/workout/ExerciseCard.tsx   index: place in the list, from 1
export function ExerciseCard(props: { exercise: WorkoutExercise; workoutId: string; index: number }): ReactNode;
// src/timer/useRest.ts   a Zustand store
export const useRest: UseBoundStore<StoreApi<{ rest: Rest | null; load(): void; start(seconds: number): void; add(seconds: number): void; stop(): void }>>;
// start(0) starts nothing. start also asks for the permission the first time ever. Never call these inside `write`.
// src/components/workout/RestBar.tsx   shows nothing without a rest; takes care of the bottom inset of its own content only if told
export function RestBar(): ReactNode; // the workout screen puts it into the footer of Screen
// src/components/Elapsed.tsx
export function Elapsed(props: { startedAt: number }): ReactNode;
// src/repo/routineRepo.ts
export function routineFromWorkout(env: Env, workoutId: string): string;
```
Routes: `/workout/[id]`, `/workout/add-exercise?workoutId=`, `/workout/summary?id=`, `/routine/edit?id=`.

## Texts and labels
The checks look for these. Everything else is free.
- `testID`s in a workout, with `e<n>` = place of the exercise and `s<n>` = place of the row, from 1:
  `e1-menu`, `e1-note`, `e1-add-set`, `e1-s1-type`, `e1-s1-previous`, `e1-s1-weight`, `e1-s1-reps`,
  `e1-s1-seconds`, `e1-s1-tick`. The tick has the role `checkbox` and its checked state.
- Row texts: previous as `60 x 8` (or `0:45`), RPE as `@8`, type as `1`, `W`, `D`.
- Set menu: `Warm-up`, `Working set`, `Drop set`, `Delete set`. Exercise menu (`Exercise menu`):
  `Move up`, `Move down`, `Note`, `Exercise history`, `Remove`. RPE sheet: `6` to `10`.
- Workout: field `Workout name`, buttons `Add exercise`, `Finish`, since 2.2 `Finish workout` and `Workout menu` with `Discard workout` in it; questions have
  `Finish`/`Keep going`, `Remove`/`Cancel`, `Discard`/`Cancel`.
- Rest bar: `testID` `rest-time` on the time as `m:ss`; buttons `-15`, `+15`, `Skip`.
- Summary: `testID`s `summary-duration`, `summary-sets`, `summary-volume`; field `Notes`; buttons
  `Save as routine`, `Done`.
- Routine form: fields `Name`, and for the n-th exercise the `testID`s `r1-less`, `r1-sets`, `r1-more`,
  `r1-from`, `r1-to`, `r1-rest`, `r1-up`, `r1-down`, `r1-remove`; buttons `Add exercise`, `Save`,
  `Delete routine` (question: `Delete`/`Cancel`). "From" above "to": `"From" can't be more than "to"`.
- First tab: `Start empty workout`, `Continue`, headings `Routines` and `Last workouts`, `New routine`.
  The buttons of a card have the labels `Start Push`, `Edit Push`, `Repeat Push` (shown as `Start`, ...).
