# Test plan, step 02: create the Expo project

Written before creating the project, from `Ironbook-plan/docs/steps/02-create-project.md`,
with the name changed to SteelDeck.

Run: `node --test verify/step02.test.mjs`, then the build and the emulator checks.

| # | Check | Pass when | How |
|---|---|---|---|
| 2.1 | Versions | Expo SDK 58 and React Native 0.88 | automatic |
| 2.2 | Packages | all 12 packages of the step are dependencies | automatic |
| 2.3 | Icons | every PNG in `reference/assets/images` is byte-identical in `mobile/assets/images` | automatic |
| 2.4 | app.json | name, ids, version, permissions, plugins, icons and splash as the step lists them; no `ios.icon` | automatic |
| 2.5 | tsconfig | the four compiler options and the `exclude` list | automatic |
| 2.6 | Scripts | `typecheck`, `test`, `check` as written; no `reset-project` | automatic |
| 2.7 | Files | `src/buildInfo.ts` exports `BUILD_TIME = 0`; no `.git` inside `mobile/`; ignore rules present | automatic |
| 2.8 | Type check | `npm run typecheck` exits 0 | automatic |
| 2.9 | Build | `npx expo run:android` builds the debug app | build log |
| 2.10 | Launch | the app runs on the emulator and shows "Edit src/app/index.tsx", no fatal error in logcat | `node --test verify/step02.device.mjs` |
| 2.11 | Identity | installed as `dev.satyansh.steeldeck`, labelled SteelDeck | automatic (device) |
| 2.12 | Icon and splash | orange ring on a dark background, not the Expo logo | screenshot, looked at |
