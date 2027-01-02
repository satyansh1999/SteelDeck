# Progress

The plan is in the `Ironbook-plan` repository next to this one. This file records where
SteelDeck stands and where it differs from the plan.

- [x] 01 Accounts and tools (Windows, Android first; Mac items deferred)
- [x] 02 Create the Expo project
- [x] 03 First builds (Android; the iPhone part needs a Mac)
- [x] 04 Copy the tested core
- [x] 05 Connect the app to the database
- [x] 06 Theme and components
- [x] 07 Tabs
- [x] 08 Exercise list
- [x] 09 Create and edit exercises
- [x] 10 Start and continue a workout
- [x] 11 Show the exercises and sets
- [x] 12 Type and tick sets
- [x] 13 Add an exercise
- [x] 14 Change a workout
- [x] 15 Finish a workout
- [x] 16 Rest timer logic (removed again by your decision, UX package 1)
- [x] 17 Rest timer on the screen (removed again; only "the screen stays on" is left)
- [x] 18 Routines
- [x] 19 Repeat and save as routine
- [x] 20 History list
- [x] 21 Workout details
- [x] 22 Calendar
- [x] 23 Settings
- [x] 24 Backup
- [ ] 25 Version 0.1 (the code is done; the signed release, real phones and two real workouts are yours, see below)
- [x] 26 Chart components
- [x] 27 Charts of one exercise
- [x] 28 Records logic
- [x] 29 Records on screen
- [x] 30 Target for today
- [x] 31 Sets per muscle (v2.0: two sections of Progress)
- [x] 32 Consistency (v2.0: the section "Workouts"; the squares of days became the shaded calendar)
- [x] 33 The Progress tab (v2.0: seven sections with time and filters)
- [ ] 34 Body weight (calculation and tests are in, no screen)
- [ ] 35 Compare with last time (calculation and tests are in, not on the summary)
- [ ] 36 Rep ranges (calculation and tests are in, no screen)

Beyond the plan:
- [x] UX package 1 (R01 to R06 of the UX requirements)
- [x] Color themes: five to choose from in Settings (`docs/specs/color-themes.md`)
- [x] Version 2.0, after the pattern of ManageExpenses ("Kakei"): four tabs with the settings behind a gear, a floating
  button for new exercises, 13 themes that are light, dark or as the phone, graphs and filters in Progress and History,
  a message with a way on in every empty tab. What changed: `CHANGELOG.md`. What was decided: `docs/specs/v2.0-brief.md`,
  `v2.0-product.md`, `v2.0-ux.md`, and `docs/specs/fresh-look.md` for the first part.

Next versions:
- [x] Version 2.2, not released yet: 181 exercises, duplicates merged, sets removed by swiping, six more sections and "Customise Progress",
  automatic backup, settings in the backup, "Discard workout" in a menu with Undo. What changed: `CHANGELOG.md`. What was decided:
  `docs/specs/v2.2-brief.md`, `v2.2-motion.md`, `v2.2-sections.md`.
- [ ] Version 3.0: sync with a backend database, steps S1 to S6 in `../Ironbook-plan/docs/version-3-sync/`. Starts when 2.0 is released.

## Checks so far
| Step | Result |
|---|---|
| 01 | 7 of 7 |
| 02 | 8 of 8 static, 2 of 2 on the emulator |
| 03 | 4 of 4 static, 2 of 2 on the emulator: the release app starts in flight mode without Metro |
| 04 | 5 of 5, and the app still bundles |
| 05 | 2 of 2 static, 6 of 6 on the debug app, 3 of 3 on the release app |
| 06 to 09 | 6 of 6 static, 22 of 22 on the emulator, looked at in light and dark |
| 10 to 19 | 5 of 5 static, 42 of 42 on the emulator, 1 of 1 on the release app, looked at in light and dark |
| 20 to 25 | 10 of 10 static, 35 of 35 on the emulator, 1 of 1 on the release app, looked at in light and dark |
| 26 to 30 | 9 of 9 static, 22 checks on the emulator, 3 of 3 on the release app, looked at in light and dark |
| UX package 1 | 4 of 4 static, 17 of 17 on the emulator |
| Color themes | 6 of 6 unit, 2 of 2 static, 8 of 8 on the emulator, 1 of 1 on the release app, all five looked at in light and dark. Also run again: 7.3, 21.2, 23.1, 23.2, 24.2, 24.6 |
| Version 2.0 | 12 of 12 static, all unit tests except the known one; on the emulator all of V.20 to V.30, looked at in light, dark, small with large text and in all 13 themes. Of the older checks those of changed screens: steps 06 to 09 (18), 10 to 19 (33), 20 to 25 (32), UX package 1 (16), themes (6). Also K.10 to K.17 and, of steps 26 to 30, 27.1, 29.3 and 30.1. R01 and the rest of steps 26 to 30 were not run again. The release app 2.0.0 is not built or checked yet |
| Version 2.2 | 36 static (S.11 not run), 344 of 344 unit tests, 52 of 52 tests of an independent check. Only what 2.2 changed was looked at on the emulator and on the iPhone simulator, with the upgrade from the 2.1.0 app on Android. Not run: animations off, TalkBack and VoiceOver, iCloud Drive, a background backup on a real iPhone, about 30 sets, the older device checks |

The static checks of a batch describe the repository at that batch. Later steps move more tests up,
so the older ones report "missing" files and another number of tests. Use those of the newest batch.

On 2027-01-02 the emulator became a Pixel 10 Pro with Android 17. Only checks of changed code ran on it:
26.1 to 27.6, 29.3 to 29.6, 30.1 to 30.6, 30.10, N.1 and the screenshots; R.1, 12.1, 12.3 to 12.6, 12.9, 14.1 to 14.4,
15.4, 21.1, 21.2, 21.4, 8.6 and all of UX package 1. The others of steps 26 to 30 passed on the emulator before, with Android 15.
Not run again since UX package 1: the other checks of steps 06 to 25.

## Better UX
The requirements are in `../Ironbook-plan/docs/5-ux-prd.md` (2027-01-02).
- W1 is built: each set starts with its own values of last time, there is no rest timer, and the backup
  reminder says the truth.
- W8 (progress) is built together with steps 26 to 36, with what it needs of W2: the ring and its colors.
  Done up to step 30: the page of an exercise, records, and the target for today. Behavior, look and checks: `docs/specs/steps-26-36.md`, `steps-26-36-design.md`, `docs/test-plans/steps-26-36.md`.
- W2 to W7 are open. W2 to W4 are meant to be done before the two real workouts of step 25.

## Open in step 25
- Make the signing key and build the signed release (`tools/build-apk.sh`).
- Install it on a real phone.
- Two real workouts, then the tag `v0.1`.
- Everything on the iPhone, once there is a Mac.

## Decisions (2027-01-01)
| Decision | Effect |
|---|---|
| The app is called SteelDeck, not Ironbook | App id `dev.satyansh.steeldeck` |
| Windows PC, Android first | iPhone build and 7-day renewal wait for a Mac. The code stays iOS-ready. |
| Node 22.24.0, portable, in `%USERPROFILE%\tools` | The system Node is unchanged. Load it with `. .\tools\env.ps1`. |
| Java 23 that is already installed, if the build accepts it | No extra JDK. It builds debug and release. |
| One copied test fails on Windows (`db/` against `db\`) and stays unchanged | `npm run check` gives 55 of 56 on this PC (62 of 63 from step 16, 70 of 71 from step 24, 117 of 118 from UX package 1, more from step 30, the number grows with every step). Every other failure counts. |
| One local commit per step | Pushed only when you ask. Version 1 is on `version-1`, version 2 on `release/v2.0` |
| Test releases are signed with the public debug key | Your own key `~/keys/steeldeck.jks` is still to be made by you (top of `tools/build-apk.sh`) before the app goes on a phone that keeps its data |

Everything that matters for a move to a Mac, and every difference from the plan, is in
[docs/platform-notes.md](docs/platform-notes.md).
