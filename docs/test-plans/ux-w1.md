# Test plan, work package W1: right data first

Written before the code, from R01 to R06 and "Acceptance W1" in
`Ironbook-plan/docs/5-ux-prd.md`. A1 to A11 are its acceptance points in that order.

Run:
1. `node --test verify/w1.test.mjs verify/step20-25.test.mjs`
2. Debug app and Metro running, one after the other: `node --test verify/w1.device.mjs`, then
   `step06-09`, `step10-19` and `step20-25.device.mjs`
3. Release app: `node --test verify/screen-on.release.mjs`

## Unit tests (`mobile/tests/`, new files `lastTime.test.ts` and `unsaved.test.ts`)
| # | Check | Pass when |
|---|---|---|
| U.1 | A1 | last time 60 x 8, 62.5 x 6: Start, Repeat and Add exercise each give exactly that |
| U.2 | A2 | last time W 40 x 10, 60 x 8, 60 x 8, routine of 3: W 40 x 10 and three times 60 x 8; example of the PRD with unequal sets too |
| U.3 | Counts | fewer planned sets than last time: only the first ones; Repeat does not add the warm-ups twice; never done: empty fields, and at least one set |
| U.4 | Kept and not kept | the type of a drop set and a time are kept; RPE and tick are not |
| U.5 | "Add set" | still copies the set above |
| U.6 | A3 | pairs by type: a new warm-up moves nothing; a type that was not there last time has no "last time" |
| U.7 | A10 | after a backup a new weight, a deleted set, a new exercise or a new note makes one changed workout, and one workout counts once; an open or a deleted workout does not count |
| U.8 | Texts | the sentences for new, changed and both, for one and for several |
| U.9 | A11 | restore of 10 workouts on an empty phone: last backup is `exportedAt`, no reminder. With a finished workout on the phone the last backup stays as it was. A time in the future or none at all is not trusted |
| U.10 | A7 | an old backup with `rest_seconds` can be restored, with its values |
| U.11 | Old tests | all pass. Only `restTimer.test.ts` is deleted and `restDefault` leaves `settings.test.ts` |

## Static (`verify/w1.test.mjs`)
| # | Check | Pass when |
|---|---|---|
| W.1 | R02 | no `timer/`, `RestBar.tsx`, `restTimer.test.ts`; no source names them; no text in the source has the word "rest"; no exact alarm permission in `app.json`; `expo-keep-awake`, `expo-notifications` and the vibration at a tick are still there |
| W.2 | Schema | `src/db` is the same as in the plan, `rest_seconds` included |
| W.3 | R03 | the permission is requested in one place only, which first checks iOS and `BUILD_TIME`; the start of the app never asks; the notice needs the switch |
| W.4 | R05 | `backupSaved` is called in one screen component only, for "Yes", and gets the time of the file, not of the answer |

`verify/step20-25.test.mjs` is changed to what is true after W1 and covers the general rules (colours,
types, length of files, packages, dates).

## On the emulator (`verify/w1.device.mjs`)
| # | Check | Pass when |
|---|---|---|
| R01.1 | A1, A4 | last time W + 3 unequal sets, "Repeat": the fields show them; four taps tick all; nothing else was typed |
| R01.2 | A2 | routine of 3 after W + 2: on the screen W, 1, 2, 3 |
| R01.3 | A1 | "Add exercise" gives the sets of last time |
| R01.4 | A3 | a set that becomes a warm-up leaves "last time" of the others |
| R02.1 | A5 | **without** the notification permission, its question not yet answered: a tick shows no question and no bar, and plans no alarm |
| R02.2 | A5 | the word "rest" is on none of: first tab, workout, its menus, picker, summary, routine form, exercise form, history, old workout, progress, settings |
| R02.3 | A7 | an old file with `rest_seconds` is restored through the file picker |
| R02.4 | Permissions | the installed app has no exact alarm permission |
| R03.1 | Android | Settings has no row about the notice |
| R04.1 | A8 | only a name: both messages, nothing stored, the message is on the screen after "Save" |
| R04.2 | Chosen | after choosing, the message goes; "Bodyweight" gives "Bodyweight reps"; an own choice of the type stays; the stored row has what was chosen |
| R04.3 | Editing | an exercise that exists keeps its values, also its type when the equipment changes |
| R05.1 | A9 | share sheet closed with Back: the question. "Not yet": not "today", the reminder is there |
| R05.2 | A9 | app killed at the question: the same |
| R05.3 | A9 | "Yes" on the first tab: "Saved. Next reminder after 3 workouts.", gone after 4 s, no reminder; Settings: "Last backup today" |
| R05.4 | Place | directly below "Start empty workout", above "Routines"; not on the summary |
| R06.1 | A10 | change a weight of an old workout after that: Settings counts one changed workout |
| R06.2 | A11 | restore 10 workouts on an empty phone: no reminder on the first tab |
| B.1 | Targets | the new buttons are at least 48 dp high |
| L | Look | light and dark: reminder, question, settings, exercise form with messages |

A6 (the screen stays on) needs the release app: 17.7 and 21.1 in `screen-on.release.mjs`. It no longer
grants the notification permission, so it also shows that the first tick asks nothing.

## Changed older checks
- 17.1 to 17.6 and 23.4 go, with every use of the rest in 18, 19, 21, 23, B and L.
- 9.3 chooses a muscle and equipment first. 13.2 too.
- 24.x and R.1 save with "Save file" and "Yes". 24.6 finds the reminder below the first button.

## Decided while planning
- `startFromRoutine` and `routineFromWorkout` still copy a `rest_seconds` that is already there, because
  two copied tests ask for it and W1 may not change those. Every new row made on a screen gets `null`.
- `backupStatus` keeps its three fields, as its copied test compares all of them: `workoutsSince` is new
  plus changed. The two numbers come from a second function.
- The time of a backup is the time of the file. A change between the file and "Yes" is not in the file.
- Not testable here: R03 on an iPhone (platform note M11).
