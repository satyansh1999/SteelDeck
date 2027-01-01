# Test plan, steps 20 to 25: history, calendar, settings, backup

One plan for the six steps, written before their code, from the step files and the rules in
`Ironbook-plan/AGENTS.md`.

Run: `node --test verify/step20-25.test.mjs`, then with the debug app installed and Metro
running: `node --test verify/step20-25.device.mjs`.

## Static
| # | Check | Pass when |
|---|---|---|
| S.1 | Files | every file that the steps create exists (list under "Interfaces") |
| S.2 | Rules | no fixed colours, no `any`, no `@ts-ignore`, no `expo-sqlite`, no own SQL writes, no `fetch`, files under 250 lines; `format/month.ts`, `format/date.ts`, `settings.ts`, `backup/backupStatus.ts` and `repo/moveWorkout.ts` import no React or Expo |
| S.3 | Unit tests | `month`, `settings` and `backupStatus` tests moved up unchanged; all pass except the known failure |
| S.4 | Core | the copied files are unchanged since step 19 |
| S.5 | Packages | none added since step 09 |
| S.6 | Settings | the keys `unit`, `rest_default`, `weekly_goal`, `step_kg`, `sets_min`, `sets_max` are read only in `settings.ts` |
| S.7 | Dates | `new Date('YYYY-MM-DD')` style parsing of a date text appears nowhere |
| S.8 | Move a workout | `moveWorkout` tested with node and the real schema: start, end and `local_date` move by the same days, across a month, a year and a leap day; refused: `2026-02-30`, `2026-13-01`, `1-1-2026`, empty, tomorrow; the sets stay as they are, only the time of their tick (`completed_at`) moves by the same amount, because charts and records sort by it |

## On the emulator
| # | Check | Pass when |
|---|---|---|
| 20.1 | Empty | "No workouts yet" |
| 20.2 | Card | name, "Fri, 1 Jan 2027", "58 min · 18 sets · 6,240 kg", exercises on one line; newest first; an open workout is not in the list |
| 20.3 | Months | a heading for each month, in the right places over a change of year |
| 20.4 | More | with 70 workouts the oldest can be reached by scrolling |
| 20.5 | Unit | in lb the volume is in lb, a whole number |
| 20.6 | Open | a tap opens the workout |
| 21.1 | Reading | date, duration, note, exercises and sets; no fields, no "Finish", no rest bar, no running time, the screen may turn off (on the release APK: `verify/screen-on.release.mjs`) |
| 21.2 | Edit | "Edit" shows the cards; a new weight is saved; "Done" shows it; the history shows the new volume |
| 21.3 | No rest | ticking a set of an old workout starts no rest and no alarm; the old `ended_at` stays |
| 21.4 | Sets and exercises | adding and deleting a set, and adding an exercise, work |
| 21.5 | Date | a right date moves the day, the start and the end; "2026-02-30" and a day in the future are refused with a message and change nothing |
| 21.6 | Delete | asks first; then back in the history without it, and the row is only marked as deleted |
| 21.7 | Repeat, routine | "Repeat" opens a new workout with the same exercises; with one open already it says so and keeps both; "Save as routine" makes the routine |
| 22.1 | Calendar | the chip shows the month of today, "N workouts", Monday first, the days marked that have a workout |
| 22.2 | Year | from January back to December of the year before, and forward again |
| 22.3 | Day | a day with two workouts shows both; a day without says so |
| 22.4 | After a change | a deleted workout also goes from the calendar |
| 23.1 | Defaults | kg, 2 min, 3, 2.5 kg, 10 and 20 |
| 23.2 | Saved | each choice is on disk at once and there after a restart |
| 23.3 | Unit | lb shows in the history, the workout and the summary; back to kg gives exactly the old numbers |
| 23.4 | Rest | a new default rest is used by the next tick |
| 23.5 | Sets | letters, 0, or a "from" above the "to" are refused with a message and change nothing |
| 24.1 | Backup | "Save backup file" opens the share sheet; the file is `steeldeck-backup-YYYY-MM-DD.json`, and importing it into an empty database with node gives back all rows |
| 24.2 | Status | "No backup yet", then "Last backup today, 0 workouts since", and the count after another workout |
| 24.3 | Reinstall | uninstall, install, restore: all workouts are back; restoring again says "Everything was already there" |
| 24.4 | Refused | a photo and a file from a newer version give their messages and change nothing |
| 24.5 | Two phones | restoring the file of another database adds its workouts, each once; the newer change wins |
| 24.6 | Reminder | from 3 workouts on the line on the first tab; not with 2, not during a workout; a tap opens Settings |
| 25.1 | Expiry notice | the code runs only on iOS with `BUILD_TIME > 0` and permission already given, and is replaced at each start (read in the code; nothing is scheduled on Android) |
| R.1 | Everything together | do a workout, find it in the list and the calendar, correct it, back it up |
| B.1 | Buttons | at least 48 dp high on the changed screens |
| L.1 | Look | screenshots of each screen, light and dark, looked at by a person or the lead |
| E.1 | Log | no fatal error and no red screen during the run |

## Only with your own phones
Step 25 itself: the signed release, the release folder and the tag `v0.1`, two real workouts in
flight mode, and everything on an iPhone.

## Interfaces (binding for code and checks)
| File | What |
|---|---|
| `src/format/date.ts` | `formatDay(localDate)` "Fri, 1 Jan 2027"; `formatMonth(year, month)` "January 2027"; `parseDay(text): Date \| null`, null if it is no real day. English names as lists, not `Intl` |
| `src/format/month.ts` | `monthGrid(year, month)` |
| `src/components/HistoryCard.tsx` | `{ workout: WorkoutSummary }`, used by the list and the calendar |
| `src/components/Calendar.tsx` | `{ selected: string \| null; onDay(date) }` |
| `src/repo/moveWorkout.ts` | `moveWorkout(env, id, newDate, today)`, throws `BAD_DATE` or `FUTURE_DATE` |
| `src/components/workout/OpenWorkout.tsx`, `FinishedWorkout.tsx` | `{ workout: Workout }`; `app/workout/[id].tsx` only loads and chooses |
| `src/settings.ts` | as in step 23 |
| `src/backup/backupStatus.ts`, `backupFile.ts` | as in step 24 |
| `src/expiryNotice.ts` | `scheduleExpiryNotice()`, called once in `app/_layout.tsx` |

testIDs: `history-<workout id>`, `chip-list`, `chip-calendar`, `month-prev`, `month-next`,
`month-title`, `month-count`, `day-YYYY-MM-DD`, `workout-edit` (Edit and Done), `workout-menu`,
`workout-date`, `unit-kg`, `unit-lb`, `rest-60` to `rest-240`, `goal-1` to `goal-7`, `step-0` to
`step-2` (left to right), `sets-min`, `sets-max`, `backup-status`, `backup-reminder`.

Labels: "List", "Calendar", "Edit", "Done", "Workout menu" (spoken), "Repeat", "Save as routine",
"Change date", "Delete workout", "Save date", "Delete workout?" with "Cancel" and "Delete",
"Save backup file", "Restore from file", "Previous month", "Next month" (spoken), "No workouts on
this day". Errors: "Enter a real date, like 2027-01-31", "The date can't be in the future",
"Enter a whole number from 1", "The first number can't be larger than the second",
"Another workout is open. Finish it first.". The text of a day for screen readers:
"Fri, 1 Jan 2027, 2 workouts".
