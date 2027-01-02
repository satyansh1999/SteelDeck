# Platform notes: Windows now, maybe a Mac later

Everything that exists only because this is built on Windows, and everything where SteelDeck
differs from `Ironbook-plan`. **Keep this up to date with every step.** The plan repository has
not been changed.

## Working on Android and iOS side by side
One checkout and one `mobile/` for both. The code is shared; `mobile/android` and `mobile/ios` are
generated from it, ignored by Git, and each script makes and touches only its own. So both can be
built at the same time, without copies.

| | Command | Needs |
|---|---|---|
| Install packages, once | `cd mobile && npm ci` | Node |
| Android debug app | `tools/build-debug.sh` | Android SDK, Java 17, a running emulator |
| iOS debug app (Mac) | `tools/build-ios.sh` | Xcode, CocoaPods, a booted simulator |
| Code for both | `cd mobile && npx expo start` | one Metro, after the builds |

A change in `src/` shows in both apps. A new native library or a change in `app.json` needs
`mobile/android` and `mobile/ios` deleted and both scripts run again.

## When you switch to a Mac
| # | What | To do on the Mac |
|---|---|---|
| M1 | `mobile/node_modules`, `mobile/android`, `mobile/ios` | Don't copy them. Run `npm ci`, then `npx expo prebuild`. |
| M2 | `tools/env.ps1`, `tools/env.sh` | Windows only, not needed. The build scripts skip them on a Mac. |
| M3 | `tools/windows-short-paths.init.gradle` | Windows only: works around the 260-character path limit (short folder `~/.sdcxx`, and `CMAKE_OBJECT_PATH_MAX=240` in place of the 1024 of React Native). The build scripts use it only on Windows; `npx expo run:android` works normally on a Mac. Delete it if Windows is never used again. |
| M4 | `tools/build-debug.sh` | Nothing. It builds for the processor of the computer: `x86_64` on the PC, `arm64-v8a` on an Apple Silicon Mac. |
| M5 | One expected unit test failure (`syncReady.test.ts`, `db/` against `db\`) | Nothing. `KNOWN_FAILURES` in `verify/lib.mjs` is empty on a Mac, so there all tests must pass and `npm run check` ends without an error. |
| M6 | `JAVA_HOME`, `ANDROID_HOME` | Set both before you run `verify/`. Java 23 works here; 17 is what the plan asks for. |
| M7 | Steps 01 and 03, iPhone part | Done on the Mac in v2.1: the simulator (`tools/build-ios.sh`) and the iPhone (`tools/iphone.env`, `refresh-iphone.sh --force`). Still to do: the 7-day renewal (`install-refresh-agent.sh`). |
| M8 | Signing key `~/keys/steeldeck.jks` | Copy it with its password, or the installed app can't be updated. |
| M9 | Line ends | `.gitattributes` keeps `*.sh` on LF. Nothing to do. |
| M10 | `verify/` | Written for both, but never run on a Mac. |
| M11 | iPhone checks of steps 20-25 and of UX package 1 | Restore a backup with non-English names (iOS guesses the encoding of a file), see the questions appear after a menu closes. The switch "Remind me before the app expires" (only with a real `BUILD_TIME`): off at first, asks for the permission, says so if refused, and the notice comes six days after a build. VoiceOver reads the messages that appear by themselves (`src/announce.ts`). |
| M14 | iPhone checks of steps 26-30 | Tap on a chart point, the look of the charts, VoiceOver on a chart, a record and "Use". |
| M15 | iPhone checks of v2.0 | Mode light against a dark phone (keyboard, alerts, status bar), sheets with the keyboard and with a question after them, a finger on a chart, VoiceOver on a chart and in the filter bar, the floating button and the Undo bar, the headers. |
| M16 | `mobile/plugins/navigation-bar.js` | Android only, does nothing on iOS. It writes into the generated `MainActivity.kt`, so build again after a change. If a new Expo version changes that file, it stops with a clear message. |
| M12 | Bash 3.2 of macOS | An empty list with `set -u` stops a script there. Write `${LIST[@]+"${LIST[@]}"}`, as the build scripts do. |
| M13 | Type errors about `'/'` after files were moved while Metro runs | Seen on Windows: `.expo/types/router.d.ts` then lists `/index`. Restart Metro; the code is right. |

## Where SteelDeck differs from the plan
| # | The plan says | SteelDeck | Matters in |
|---|---|---|---|
| P1 | Ironbook, `dev.satyansh.ironbook`, scheme `ironbook://` | SteelDeck, `dev.satyansh.steeldeck`, `steeldeck://` | 25, 26 (link), 39 (`appId`), `AGENTS.md`, the QA workflow |
| P2 | File names `ironbook-...apk`, `ironbook-backup-...json`, folder `ironbook-release` | `steeldeck-...` | 24, 25 |
| P3 | Same name inside | The database `ironbook.db` and the backup mark `app: 'ironbook'` were kept: the copied core and its tests stay unchanged, and nobody sees them | 04, 24 |
| P4 | `npx expo run:android` | On Windows `tools/build-debug.sh`, then `npx expo start` | every step |
| P5 | `npm run check` passes completely | 55 of 56 on Windows until step 16, 62 of 63 from step 16, 70 of 71 from step 24 (see M5) | every step |
| P6 | `reference/` is in the folder above `mobile/` | It is in `../Ironbook-plan/reference` | 04 and later copies |
| P7 | `tools/build-apk.sh` as given | Rewritten: runs on Windows too, and `STEELDECK_KEY=debug` for tests | 03, 25 |
| P8 | Visual QA with an iPhone 17 Pro simulator and Maestro | Android 17 emulator `pixel_10_pro` (until 2027-01-02 Android 15, `steeldeck`), driven by `verify/*.device.mjs` | every screen, 39 |
| P9 | Step 06: `Field`, `Button`, `Chip` with fixed props | Optional `testID`; `Field` also `onBlur`, `Button` also `accessibilityLabel`, needed from step 12 on | 06 |
| P10 | Steps 16 and 17: rest timer | Built, then removed by decision of the owner (UX package 1), with its settings, form fields and alarm permissions. Only "the screen stays on" is left. The columns `rest_seconds` stay, so the schema and old backups are unchanged | 16, 17, 18, 23 |
| P11 | Step 21: a new date moves `local_date`, `started_at` and `ended_at` | Also `completed_at` of the sets, because `sessionPoints` in `strength.ts` sorts by it; else a moved workout is in the wrong place in charts and records | 21, 27, 28 |
| P12 | Step 23: `Chip` for choices, `getSetting` for each key | Own `ChoiceRow`, 48 high, as `Chip` is 36; one query for all keys; the weight step changes along with the unit | 23 |
| P13 | Step 24: `file.write(text)` | It returns a promise in SDK 58, so it is awaited | 24, 37 |
| P14 | Step 13: "New exercise" in the picker opens `exercise/edit` | It opens as a modal (`fromModal`), because the picker is one. Else expo-router warns, and the warning covers "Save" in a debug app | 13 |
| P15 | Step 20: whole numbers for the volume in the history | Also in the summary of step 15 (`format/volume.ts`), so that both screens show the same number | 15, 20 |
| P16 | Steps 17 and 21: see that the screen stays on, or may turn off | Only true in a release app: a debug app of Expo always keeps the screen on. `verify/screen-on.release.mjs` checks the release APK | 17, 21 |
| P17 | `addSet` fills a new set from the set before it | Only for the button "Add set". Starting, repeating and adding an exercise use `addSetsFromLastTime`: each set its own values of last time. In the copied `workoutRepo.ts` and `routineRepo.ts` | 04, 13, 19 |
| P18 | Step 24: a closed share sheet counts as a backup | Only "Yes" counts, changed old workouts count as not saved, and a restore on an empty phone counts as a backup. In the copied `backup.ts` too | 04, 24 |
| P19 | Step 25: the expiry notice is sent if the permission is there | It has its own switch, because nothing else asks for the permission any more | 25 |
| P20 | `tests/settings.test.ts` has `restDefault`, and there is a `restTimer.test.ts` | The first lost it, the second is deleted | 16, 23 |
| P21 | Step 26: charts as given, `steeldeck://chart-test` | Optional `testID`s and an info button. A tap takes the nearest point. The library draws only lines, bars and grid; header, labels and taps are in `ChartFrame.tsx`, so an update of `react-native-gifted-charts` needs a look at its geometry | 26, 41 |
| P22 | Step 29: records for weight exercises, counted by sets | Also for bodyweight exercises, never in the first workout with an exercise, and the summary counts exercises (`shownRecords`) | 28, 29 |
| P23 | Step 30: a tap fills the first open set | "Use" fills every working set that had the top weight last time. Drop sets are ignored through an own query (`targetSets`), `target.ts` and `strength.ts` are as in the plan. No advice about a longer pause | 30 |
| P24 | (Planned) Step 31: 11 rows | The 5 furthest below the target, then "Show all 11" | 31 |
| P25 | (Planned) Step 32: `DaysCard` with 26 weeks of squares, `WeeksCard` | A ring and 12 small bars with their numbers. There is no `DaysCard` | 32, 33 |
| P26 | (Planned) Step 33: percent against the last 4 weeks at once | Only after 4 weeks of training | 33 |
| P27 | (Planned) Step 35: "Volume +120 kg, 1RM +2.1 kg" | In words: "One rep more than last time". The numbers are on the page of the exercise | 35 |
| P28 | "60 kg x 8" | "60 kg × 8" on every screen | 11, 15, 21 |
| P29 | `tests/later/big.test.ts` | Its imports only work from `tests/`. Copied there by hand it passes; it moves in step 40 | 40 |
| P30 | Step 11: a plain `TextInput` for weight and reps | On Android it gets no touches until it has the focus, and the box around it opens it (`SetInput.tsx`). Else a swipe that starts on a centered field does not scroll the workout | 11, 12 |
| P31 | No `metro.config.js` | There is one, only for `react-native-gifted-charts` 1.4.83: a release build took its `dist`, which needs the undeclared package `tslib`, and stopped. Now both builds use its source. On a Mac too | 26, 41 |
| P32 | Step 07: five tabs with Settings | Since v2.0 four tabs; Settings is a page behind a gear, as in Kakei (`docs/specs/v2.0-ux.md`) | 07, 23 |
| P33 | Steps 31 to 36: `app/(tabs)/progress.tsx` with week, days, muscles, strength, body weight | Since v2.0 seven sections with one time and one filter (`docs/specs/v2.0-product.md`). Takes the place of P24 to P27. Left for later: the page of one muscle, body weight on the screen, the comparison after a workout. An older draft is on the local branch `steps-31-36-wip` | 31 to 36 |
| P34 | `weeklyMuscleSets`, `recentSets`, `doneSets` for the Progress tab | They also count an open workout, so Progress reads with own queries (`repo/analysisRepo.ts`). The copied functions are unchanged | 31 to 36 |
| P35 | One theme, light and dark of the phone | 13 themes (Navy is the first choice), and "Mode" in the settings | 06, 23 |
| P36 | Exercises and routines are merged by their id only | Since v2.2 also by what they are: the same name and tracking, the same routine, the same workout (`backup/duplicates.ts`). A merged row stays as deleted with `deleted_at = 1` and remembers in its notes which one took its place, so that older files still lead to it | 04, 24, 37 |
| P37 | A backup has the synced tables | Since v2.2 also `settings` at the top of the file. Older versions ignore it. Still schema version 1 | 24, 37 |
| P38 | `package.json` has `main: expo-router/entry` | `index.ts`, which also defines the background task: without a screen expo-router does not load `_layout` | 41 |
| P39 | Only the share sheet for backups | Automatic backup into a folder (`src/autoBackup`). On the iPhone the access to the folder comes from our own module `mobile/modules/backup-folder` (a bookmark), because Expo loses it when the app closes. After a change there: delete `mobile/ios` and run `tools/build-ios.sh` | 24 |
| P40 | 56 starter exercises | 181 since v2.2. An id is never changed or used again; a new name also goes into `RENAMED` in `seedExercises.ts` | 04 |

**Automatic backup in the background:** the system decides when. `expo-background-task` only runs with a network and without a low battery, although a backup needs no network. Every start of the app looks as well. The iPhone simulator never runs it. Never set `UIFileSharingEnabled` or `LSSupportsOpeningDocumentsInPlace`: the database is in Documents and would be seen in Files.

## Worth changing in the plan repository one day
Your decision; nothing was done.
- `reference/tests/syncReady.test.ts`: make the file names use `/`, then M5 and P5 go away.
- Steps 24, 25, 26, 39, `AGENTS.md` and `reference/tools`: the new name, if the plan should follow SteelDeck.
