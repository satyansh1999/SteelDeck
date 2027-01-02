# Test plan: fresh look

Written before the code, from `docs/specs/fresh-look.md`.

## Unit
| # | Check | Pass when |
|---|---|---|
| K.1 | Next up | never done before done; among never done the order of the list; else the longest ago; deleted and open workouts don't count |
| K.2 | Last done | today, yesterday, 5 days ago, not done yet; over a change of year |
| K.3 | Search | name, note, exercise, exercise note; several words; capital letters; `%` and `_` are ordinary characters; no deleted exercise; the same numbers as `listWorkouts` |
| K.4 | Month totals | workouts and sets without warm-ups, in the order of the list, also during a search |
| K.5 | Restore | the workout with all its sets is back; a set deleted earlier stays away; a row deleted by an older version comes back too |
| K.6 | Recently deleted | only finished ones, only 30 days, newest first |
| K.7 | Shade | 0 sets none, the day with the most the darkest, one day alone the darkest |

## Static
| # | Check | Pass when |
|---|---|---|
| K.8 | Rules | files under 250 lines, no fixed colours, no new package, no type error, only the known failure |

## Emulator (`verify/fresh-look.device.mjs`)
| # | Check | Pass when |
|---|---|---|
| K.10 | First tab | week with the right volume, "Next up" is the right routine and starts it, the card and the rows open the right thing, one filled button |
| K.11 | First tab, empty | no week card, "Start empty workout" |
| K.12 | After a workout | the week shows the new volume, "Next up" has moved on |
| K.13 | Search | finds by name and by exercise, totals of the month follow, nothing found and clear |
| K.14 | Swipe | a short swipe deletes nothing, a long one deletes; "Undo" brings it back with its sets |
| K.15 | Several | two swipes: "2 workouts deleted", Undo brings both back |
| K.16 | Recently deleted | the workout is there, "Restore" brings it into the history |
| K.17 | Sizes | new buttons and rows at least 48 dp |
| K.18 | Looked at | first tab, history, calendar, Undo bar, Recently deleted; light, dark, small with large text |
| K.19 | Log | no fatal error, no red screen |

Run again because their screens change: 10.1, 10.2, 18.1, 18.4, 18.5, 19.1 to 19.4, 20.1 to 20.4, 21.6, 22.1 to 22.4, 24.6, R01.1, R05.1, 29.3, T.9.
