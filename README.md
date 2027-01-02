# SteelDeck
An app to track workouts and monitor progress. Android first, written in React Native (Expo); everything stays on the phone.

Current version: **2.2.0** ([changelog](CHANGELOG.md))

- `mobile/` is the app, `verify/` the checks, `tools/` the build scripts.
- Android and iOS are built from the same checkout: `tools/build-debug.sh` and `tools/build-ios.sh`, then `npx expo start` in `mobile/` ([details](docs/platform-notes.md#working-on-android-and-ios-side-by-side)).
- [PROGRESS.md](PROGRESS.md) says what is done, [docs/platform-notes.md](docs/platform-notes.md) what differs on Windows and a Mac.
- Plans and designs are in `docs/specs`, test plans in `docs/test-plans`.
