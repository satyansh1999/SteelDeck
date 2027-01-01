# Test plan, step 04: copy the tested core

Written before copying, from `Ironbook-plan/docs/steps/04-copy-core.md`.

Run: `node --test verify/step04.test.mjs`

| # | Check | Pass when | How |
|---|---|---|---|
| 4.1 | Source | every file of `reference/src` is in `mobile/src`, unchanged | automatic |
| 4.2 | Tests | every file of `reference/tests`, also `later/`, is in `mobile/tests`, unchanged | automatic |
| 4.3 | Check | the type check passes | automatic |
| 4.4 | Count | 56 tests run, none fail except the known one | automatic |
| 4.5 | No cloud | no `src/sync`, no Supabase package | automatic |
| 4.6 | Pure logic | the copied files import no React or Expo, except `db/expoDb.ts` | automatic |
| 4.7 | Build | Metro still bundles the app for Android | `npx expo export --platform android` |

Known on Windows: `syncReady.test.ts`, "only src/db and the starter exercises write SQL", fails
because it compares with `db/` and Windows lists `db\`. Decided on 2027-01-01 to leave the test as
it is. So 55 of 56 pass here and `npm run check` ends with an error; any other failure counts.
