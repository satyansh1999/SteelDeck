# Test plan: color themes

Written before the code, from `docs/specs/color-themes.md`.

## Unit (`mobile/tests/themes.test.ts`)
| # | Check | Pass when |
|---|---|---|
| T.1 | Palettes | 5 themes, each with light and dark, all with the same keys and six-digit colors |
| T.2 | Default | `steel` has exactly the colors from before; empty, unknown and old values give `steel` |
| T.3 | Text | at least 4.5 : 1: `text`, `textDim`, `accent`, `danger` on `background` and `card`; `text` on `accentSoft`, `emberSoft`, `successSoft`; `onAccent` on `accent`. One known exception: the blue of `steel` in light mode on `background`, 4.32, unchanged from before |
| T.4 | Graphics | at least 3 : 1: `outline`, `ember`, `success` on `background` and `card`; `ember` on `emberSoft` |
| T.5 | Meaning | `success` and `danger` are the same in all themes; no two themes have the same `accent` |

## Static (`verify/themes.test.mjs`)
| # | Check | Pass when |
|---|---|---|
| T.6 | Colors | only `themes.ts` has fixed colors; all other files use `useTheme()` |
| T.7 | Check | no type error, only the known failure on Windows |

## Emulator (`verify/themes.device.mjs`)
| # | Check | Pass when |
|---|---|---|
| T.8 | Fresh start | five rows, "Steel and ember" is checked, nothing is stored |
| T.9 | Choose | each theme in turn: only that row is checked, the button "Save backup" has its main color at once, and the key is on disk |
| T.10 | Restart | after closing and starting, the theme is still there, on the first screen too |
| T.11 | Other screens | with "Violet": the tab bar, the week ring (on the chart page until step 31), a chart and a record have its colors |
| T.12 | Dark | switching the phone to dark changes to the dark colors of the same theme, without a restart |
| T.13 | Broken value | `color_theme` = "nonsense" starts with "Steel and ember", no error |
| T.14 | Size and labels | each row at least 48 dp high; the name is the label |
| T.15 | Log | no fatal error, no red screen |
| T.16 | Looked at | Settings, the page of an exercise and an open workout in all five themes, light and dark |
