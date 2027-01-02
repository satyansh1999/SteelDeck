# Test plan, steps 06 to 09: components, tabs, exercise list, exercise form

One plan for the four steps, written before their code, from the step files and the
"Screens" rules of `Ironbook-plan/AGENTS.md`.

Run: `node --test verify/step06-09.test.mjs`, then with the debug app installed and Metro
running: `node --test verify/step06-09.device.mjs`.

## Static
| # | Check | Pass when |
|---|---|---|
| 6.1 | Theme | `src/theme.ts` holds the 10 light and 10 dark colours of the step, `space`, `radius`, `useTheme`, `type Theme` |
| 6.2 | Components | `Screen`, `AppText`, `Button`, `Card`, `Chip`, `Field`, `EmptyState` have a file each in `src/components/ui/` and are exported by `index.ts` |
| 6.3 | Rules | in `src/app` and `src/components`: no fixed colours, no `any`, no `@ts-ignore`, no `expo-sqlite`, no own SQL writes, no `fetch`, files under 250 lines |
| 7.1 | Routes | the five tab files exist, `src/app/index.tsx` does not; `Tabs` comes from `expo-router`; no `NativeTabs` |
| 7.2 | Package | `@expo/vector-icons` is the only package added since step 05 |
| 9.1 | Core untouched | step 04 checks still pass: core unchanged, type check passes, 56 tests with only the known failure |

## On the emulator, fresh install
| # | Check | Pass when |
|---|---|---|
| 7.3 | Tabs | Workout, History, Progress, Exercises and Settings all open and show their title |
| 8.1 | List | the Exercises tab shows "Ab wheel" first, with "Core · Other" below it |
| 8.2 | Search | "press" shows "Bench press" and "Leg press" and not "Ab wheel" |
| 8.3 | Search with muscle | "press" with the chip "Quads" shows "Leg press" and not "Bench press"; "All" brings "Bench press" back |
| 8.4 | Nothing found | "zzz" shows "No exercise found" |
| 8.5 | First tap | with the keyboard open, one tap on a row opens the exercise |
| 8.6 | Detail | the exercise screen shows the name, the muscles and "Edit" |
| 9.2 | Empty name | "Save" without a name shows "Enter a name" and stays on the form |
| 9.3 | Same name | "bench PRESS" shows "There is already an exercise with this name" |
| 9.4 | Create | "Landmine press" can be saved and is found in the list |
| 9.5 | Main muscle | the chosen main muscle is not offered under the other muscles |
| 9.6 | Rename | the new name shows in the detail screen and the list at once |
| 9.7 | Archive | "Archive" makes the list row say "· Archived"; "Bring back" removes it |
| 9.8 | Type in use | changing the type of an exercise that a workout uses shows "The type can't change, because you already used this exercise" |
| 9.9 | Kept | rename "Squat", close the app completely, open it: the new name is there |
| 9.10 | On disk | the custom exercise is one row with `is_custom = 1`; the renamed starter exercise keeps its id and `is_custom = 0` |
| 9.11 | Errors | no crash or JavaScript error in logcat during all of this |

## Looked at, light and dark
Screenshots of a screen with every component, all five tabs, the list, the detail screen and
the form. Pass when: text is readable, nothing is cut off or under the status or navigation
bar, buttons are at least 48 high, headers and the tab bar follow the theme.

## Texts and labels
The checks look for these. Everything else is free.
- Tabs: `Workout`, `History`, `Progress`, `Exercises`, `Settings`.
- Exercise list: search field labelled `Search`; chips `All`, `Chest`, ... `Core`; second line
  `Chest · Barbell`; footer button `New exercise`.
- Form: field labels `Name` and `Notes`; section headings `Main muscle`, `Other muscles`,
  `Equipment`, `Type`; buttons `Save`, `Archive`, `Bring back`.
- A `Field` gives its `label` to the input as `accessibilityLabel`; a `Chip` and a `Button` have
  their label as `accessibilityLabel`, and a `Chip` has `accessibilityState.selected`.
- Section chips that repeat a name (main muscle and other muscles) are told apart by `testID`:
  `main-<muscle>`, `other-<muscle>`, `equipment-<name>`, `type-<tracking>`. `Chip` accepts an
  optional `testID`.

Known on Windows: `syncReady.test.ts`, "only src/db and the starter exercises write SQL", fails
because it compares with `db/` and Windows lists `db\`. Decided on 2027-01-01 to leave the test as
it is. So 55 of 56 pass here and `npm run check` ends with an error; any other failure counts.
