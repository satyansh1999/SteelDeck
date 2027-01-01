# Platform notes: Windows now, maybe a Mac later

Everything that exists only because this is built on Windows, and everything where SteelDeck
differs from `Ironbook-plan`. **Keep this up to date with every step.** The plan repository has
not been changed.

## When you switch to a Mac
| # | What | To do on the Mac |
|---|---|---|
| M1 | `mobile/node_modules`, `mobile/android`, `mobile/ios` | Don't copy them. Run `npm ci`, then `npx expo prebuild`. |
| M2 | `tools/env.ps1`, `tools/env.sh` | Windows only, not needed. The build scripts skip them on a Mac. |
| M3 | `tools/windows-short-paths.init.gradle` | Windows only: works around the 260-character path limit (short folder `~/.sdcxx`, and `CMAKE_OBJECT_PATH_MAX=240` in place of the 1024 of React Native). The build scripts use it only on Windows; `npx expo run:android` works normally on a Mac. Delete it if Windows is never used again. |
| M4 | `tools/build-debug.sh` | Builds for `x86_64` by default, the emulator of this PC. An emulator on an Apple Silicon Mac needs `STEELDECK_ARCHS=arm64-v8a`. |
| M5 | One expected unit test failure (`syncReady.test.ts`, `db/` against `db\`) | Nothing. `KNOWN_FAILURES` in `verify/lib.mjs` is empty on a Mac, so there all tests must pass and `npm run check` ends without an error. |
| M6 | `JAVA_HOME`, `ANDROID_HOME` | Set both before you run `verify/`. Java 23 works here; 17 is what the plan asks for. |
| M7 | Steps 01 and 03, iPhone part | Still to do: Xcode, CocoaPods, Developer Mode, `tools/iphone.env`, `refresh-iphone.sh`, the 7-day renewal. The app has never been built or run on iOS. |
| M8 | Signing key `~/keys/steeldeck.jks` | Copy it with its password, or the installed app can't be updated. |
| M9 | Line ends | `.gitattributes` keeps `*.sh` on LF. Nothing to do. |
| M10 | `verify/` | Written for both, but never run on a Mac. |
| M11 | iPhone checks of steps 20-25 | Restore a backup with non-English names (iOS guesses the encoding of a file), see the questions appear after a menu closes, and the "expiry" notice six days after a build. |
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
| P8 | Visual QA with an iPhone 17 Pro simulator and Maestro | Android 15 emulator `steeldeck`, driven by `verify/*.device.mjs` | every screen, 39 |
| P9 | Step 06: `Field`, `Button`, `Chip` with fixed props | Optional `testID`; `Field` also `onBlur`, `Button` also `accessibilityLabel`, needed from step 12 on | 06 |
| P10 | Step 17: date trigger | Also `delivery: 'alarmClock'`, so that the alarm is on time; Android shows an alarm icon during a rest | 17 |
| P11 | Step 21: a new date moves `local_date`, `started_at` and `ended_at` | Also `completed_at` of the sets, because `sessionPoints` in `strength.ts` sorts by it; else a moved workout is in the wrong place in charts and records | 21, 27, 28 |
| P12 | Step 23: `Chip` for choices, `getSetting` for each key | Own `ChoiceRow`, 48 high, as `Chip` is 36; one query for all keys; the weight step changes along with the unit | 23 |
| P13 | Step 24: `file.write(text)` | It returns a promise in SDK 58, so it is awaited | 24, 37 |
| P14 | Step 13: "New exercise" in the picker opens `exercise/edit` | It opens as a modal (`fromModal`), because the picker is one. Else expo-router warns, and the warning covers "Save" in a debug app | 13 |
| P15 | Step 20: whole numbers for the volume in the history | Also in the summary of step 15 (`format/volume.ts`), so that both screens show the same number | 15, 20 |
| P16 | Steps 17 and 21: see that the screen stays on, or may turn off | Only true in a release app: a debug app of Expo always keeps the screen on. `verify/screen-on.release.mjs` checks the release APK | 17, 21 |

## Worth changing in the plan repository one day
Your decision; nothing was done.
- `reference/tests/syncReady.test.ts`: make the file names use `/`, then M5 and P5 go away.
- Steps 24, 25, 26, 39, `AGENTS.md` and `reference/tools`: the new name, if the plan should follow SteelDeck.
