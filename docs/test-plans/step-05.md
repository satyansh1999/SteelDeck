# Test plan, step 05: connect the app to the database

Written before writing the code, from `Ironbook-plan/docs/steps/05-app-database.md`.

Run: `node --test verify/step05.test.mjs`, then with the debug app installed and Metro
running: `node --test verify/step05.device.mjs`.

| # | Check | Pass when | How |
|---|---|---|---|
| 5.1 | Interface | `src/appDb.ts` exports `env`, `initDatabase`, `dataChanged`, `onWrite`, `write`, `useDbQuery` | automatic |
| 5.2 | Check | the type check passes, 56 tests with only the known failure | automatic |
| 5.3 | First start | a fresh install shows all starter exercises (56 until 2.1, 181 since 2.2) | automatic (device) |
| 5.4 | Write | each tap on the button adds 1, and the screen updates by itself | automatic (device) |
| 5.5 | Kept | after closing the app completely the number is the same | automatic (device) |
| 5.6 | On disk | All starter exercises (`dirty = 0`), the added ones `dirty = 1`, one `device_id`, schema version 1 | automatic (device) |
| 5.7 | Same phone id | `device_id` does not change between starts | automatic (device) |
| 5.8 | Broken database | a database from a newer app shows "Your workouts could not be opened. Do not delete the app." and the error, and is not changed | automatic (device) |
| 5.9 | Errors | no crash or JavaScript error in logcat during 5.3 to 5.5 | automatic (device) |
| 5.10 | Release build | the release APK with the database also passes 5.3 to 5.5 | `step05.release.mjs` |
| 5.11 | Look | the count and the button are readable and not under the header | screenshot, looked at |
| 5.12 | Clean up | the app and its test exercises are uninstalled afterwards | automatic (device) |

The temporary screen of this step shows the text `Exercises: <number>` and a button
`Add test exercise`. The checks look for exactly these.

Known on Windows: `syncReady.test.ts`, "only src/db and the starter exercises write SQL", fails
because it compares with `db/` and Windows lists `db\`. Decided on 2027-01-01 to leave the test as
it is. So 55 of 56 pass here and `npm run check` ends with an error; any other failure counts.
