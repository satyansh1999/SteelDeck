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
- [x] 16 Rest timer logic
- [x] 17 Rest timer on the screen (sound and vibration on a real phone still to be felt)
- [x] 18 Routines
- [x] 19 Repeat and save as routine
- [x] 20 History list
- [x] 21 Workout details
- [x] 22 Calendar
- [x] 23 Settings
- [x] 24 Backup
- [ ] 25 Version 0.1 (the code is done; the signed release, real phones and two real workouts are yours, see below)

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

The static checks of a batch describe the repository at that batch. Later steps move more tests up,
so the older ones report "missing" files and another number of tests. Use those of the newest batch.

## Next: better UX
The requirements are in `../Ironbook-plan/docs/5-ux-prd.md` (2027-01-02), nothing of it is built yet.
- W1 comes first. It fixes sets that start with the values of last time's first set, and removes the rest timer.
- W1 to W4 are meant to be done before the two real workouts of step 25.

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
| One copied test fails on Windows (`db/` against `db\`) and stays unchanged | `npm run check` gives 55 of 56 on this PC (62 of 63 from step 16, 70 of 71 from step 24). Every other failure counts. |
| One local commit per step | Nothing is pushed |
| Test releases are signed with the public debug key | Your own key `~/keys/steeldeck.jks` is still to be made by you (top of `tools/build-apk.sh`) before the app goes on a phone that keeps its data |

Everything that matters for a move to a Mac, and every difference from the plan, is in
[docs/platform-notes.md](docs/platform-notes.md).
