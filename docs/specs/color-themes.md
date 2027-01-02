# Color themes

Written 2027-01-02, before the code. Request: "Allow users to select from multiple color themes."

## What the user gets
Settings has a section "Color theme" with five rows. A tap changes the whole app at once, and the choice
is still there after a restart.

| Theme | Key | Main color | Second color (ring, trophy) |
|---|---|---|---|
| Steel and ember (default) | `steel` | blue | orange |
| Ocean | `ocean` | teal blue | coral |
| Violet | `violet` | violet | gold |
| Copper | `copper` | copper brown | teal |
| Graphite | `graphite` | black, or white in dark mode | orange |

## Rules
| Topic | Rule |
|---|---|
| Light and dark | Each theme has both. The phone decides which one is used, as before |
| Default | Nothing changes for somebody who never opens the setting: `steel` has exactly the old colors |
| Same meaning everywhere | `success` (ticked) and `danger` (delete) are the same in all themes. No theme has a green or red main color, so that a button never looks like "done" or "delete" |
| Backgrounds | Slightly tinted to fit the theme |
| Readable | Text at least 4.5 : 1, edges, icons and chart parts at least 3 : 1, in all ten palettes. A unit test calculates it. Exception: the old blue of `steel` as text on the grey background has 4.32 |
| Stored | Key `color_theme` in the table `settings`. Unknown or broken: `steel` |
| Backup | Not in the backup file, like all other settings |
| If the database can't be opened | The error screen uses `steel` |

## Screen
Section "Color theme", hint "Light or dark follows your phone.", after "Sets per muscle and week". One card, a row per
theme, at least 56 high: two dots in the colors of that theme (for the light or dark mode of now), the name, and a
check mark at the chosen one. Role "radio" with its state; spoken with the name. The dots are not spoken.
testIDs: `theme-<key>`.

## Code
- `src/themes.ts`: the type, the palettes, names, `themeKeyOf(text)`. No React, so that Node can test it.
- `src/theme.ts`: `useTheme()` as before for all components, `loadTheme()` at the start, `chooseTheme(key)`. The chosen
  key is kept in a small store, because every component asks for the colors: a query each time would be too slow.
- `src/components/settings/ThemePicker.tsx`.

## Not included
Own colors, a fixed light or dark mode in the app, other app icons. The icon and the start screen keep the
colors of Steel and ember, because they are part of the installed app.
