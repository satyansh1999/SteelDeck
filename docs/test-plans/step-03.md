# Test plan, step 03: first builds

Written before doing the step, from `Ironbook-plan/docs/steps/03-first-builds.md`.
Android only for now. The signing key has a password that only you should know, so the
checks build with the public debug key. Signing with your own key is yours to do.

Run: `node --test verify/step03.test.mjs`, then `node --test verify/step03.device.mjs`.

| # | Check | Pass when | How |
|---|---|---|---|
| 3.1 | Tools | the scripts of `reference/tools` are in `tools/`, renamed to steeldeck, LF line ends, valid bash | automatic |
| 3.2 | No key | `tools/build-apk.sh` without a key stops with "No key at ..." before building | automatic |
| 3.3 | Release build | `tools/build-apk.sh` with the debug key runs to the end and writes `dist/steeldeck-0.1.0.apk` | build log |
| 3.4 | Signature | `apksigner verify` accepts the APK | automatic |
| 3.5 | Contents | package `dev.satyansh.steeldeck`, label SteelDeck, version 0.1.0, both exact-alarm permissions | automatic |
| 3.6 | Standalone | installed APK starts with no Metro server, in flight mode | automatic (device) |
| 3.7 | Stays up | still running after a force-stop and second start, no fatal error | automatic (device) |

## Yours
| Item | Why |
|---|---|
| Make `~/keys/steeldeck.jks` and back it up with its password | A password only you should know |
| Install the signed APK on your Android phone, watch Play Protect | Your phone |
| All iPhone items and the automatic renewal | Needs a Mac |
