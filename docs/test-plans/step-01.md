# Test plan, step 01: accounts and tools

Written before doing the step, from `Ironbook-plan/docs/steps/01-accounts-and-tools.md`.
The step file is for a Mac. This project is built on Windows, Android first, so the
Mac-only items are listed as deferred, not as passed.

Run: `node --test verify/step01.test.mjs` (after `. .\tools\env.ps1`)

| # | Check | Pass when | How |
|---|---|---|---|
| 1.1 | Node | `node --version` is 22.18 or newer | automatic |
| 1.2 | Node runs TypeScript tests | `node --test` runs a `.ts` test file with no flag | automatic |
| 1.3 | Java | `java -version` is 17 or newer and `JAVA_HOME` points to it | automatic |
| 1.4 | adb | `adb version` prints a version | automatic |
| 1.5 | Android SDK | `ANDROID_HOME` has a platform, build-tools and the emulator | automatic |
| 1.6 | Emulator | an AVD exists, boots, and reports `sys.boot_completed = 1` | automatic |
| 1.7 | Git | SteelDeck is a repository with a `user.email` | automatic |
| 1.8 | Java can build the app | a Gradle build succeeds with that Java | step 02 (check 2.9) |

## Deferred or yours
| Item | Why |
|---|---|
| Xcode, Personal Team, CocoaPods, iPhone Developer Mode | Needs a Mac |
| USB debugging on an Android phone | Your phone. The emulator stands in until then. |
