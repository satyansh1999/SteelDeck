# Test plan, steps 26 to 36: progress and analytics

Written before the screens, from `docs/specs/steps-26-36.md` (texts, testIDs, functions), the step files and "Acceptance W8"
in `Ironbook-plan/docs/5-ux-prd.md`. W8.1 to W8.3 are its three points.

Suggested files: unit checks in `mobile/tests/`, `verify/step26-36.test.mjs`, `verify/step26-36.device.mjs`. The device
checks run **once, after everything is built**, on the emulator only (`assertEmulator`).

## Unit tests
| # | Step | Check | Pass when |
|---|---|---|---|
| U.1 | all | Copied tests | `records`, `target`, `overview`, `bodyWeightRepo`, `compare`, `recentSets` moved up from `tests/later/` **unchanged**; they and all old tests pass except the known failure. `strength.test.ts` is unchanged |
| U.2 | 26 | Scale | line starts below the smallest value, bars at 0; 0, 1, equal and negative values; at most 3 lines and 6 labels, the newest labelled |
| U.3 | 28 | `shownRecords` | first workout 60 × 8, 62.5 × 6: none. Second workout 65 × 5: one. Bodyweight: +10 × 1 and +5 × 5, later +8 × 8 (only `e1rm`): none; 0 × 8, later 0 × 9: one with `reps_at_weight`. `duration`: none |
| U.4 | 28 | Example | data A below: 4 events, newest first 62.5 × 10 [reps], 62.5 × 8 [weight], 60 × 12 [e1rm, reps], 60 × 10 [e1rm, reps] |
| U.5 | 29 | `recordText` | the texts for 0, 1, 2, 3 and 5 exercises; of 62.5 × 9 and 65 × 5 in one workout 65 × 5 is named; "Pull-up 10 reps", "Dip +5 kg × 8"; lb |
| U.6 | 30, W8.1 | Target texts | the six rows of the table in section 6 of the spec, exactly. 60 × 11 and 50 × 12: "Try 60 kg × 12", "One rep more than your weakest set" |
| U.7 | 30, W8.1 | Drop set | last time 60 × 12, 60 × 12, drop 40 × 15: "Try 62.5 kg × 8". Warm-up, unticked, deleted, unfinished and later workouts are ignored |
| U.8 | 30 | lb | 135 lb × 12 with a 5 lb step: "Try 140 lb × 8" |
| U.9 | 30 | `isStalled` in use | best 100 × 5 on 2026-10-01, then 95, 100, 100, 97.5 × 5 from 2026-12-05 each week, today 2027-01-01: true; with 102.5 at the end: false (copied test) |
| U.10 | 31 | `muscleRows`, `muscleText` | no sets: order of `MUSCLES`. chest 3, triceps 1.5, back 0: back before triceps before chest. 4: "4 of 10"; 7.5: "7.5 of 10"; 10, 12 and 20: only the number; 20.5: "20.5 high" |
| U.11 | 31 | `muscleExercises` | 3 bench, 2 pushdown, a warm-up, a deleted set: triceps = Triceps pushdown 2, Bench press 1.5, sum 3.5 = `weeklyMuscleSets`. The Sunday before the week does not count |
| U.12 | 32 | `goalText` | goal 3: 0 "3 more to reach your goal", 2 "1 more ...", 3 and 4 "Goal reached" |
| U.13 | 32 | New Year | today 2027-01-02, workouts 2026-12-29 and 2027-01-01: this week has 2. `perWeek` from 2026-10-12 gives 12 weeks, the last is 2026-12-28. On 2027-01-04 a new week with 0 |
| U.14 | 33 | `strengthRow` | 2 points: null. 76, 80, 84, 79.1667, 83.3333: "83.3 kg", "+7.3 kg estimated"; in lb "183.7 lb", "+16.1 lb estimated". 80, 84, 76: "-4 kg estimated", less. Equal: "No change". Reps 8, 9, 10: "10 reps", "+2 reps". 45, 60, 75 s: "1:15", "+0:30". Dip with 0, 0, +5: "+5 kg", "+5 kg" |
| U.15 | 33 | `strengthHint` | the three sentences for 0, 1, 2 |
| U.16 | 33 | `hasUsualWeek` | today 2027-01-02: first workout 2026-11-30 true, 2026-12-06 true (same week), 2026-12-07 false |
| U.17 | 33 | `compareWeek` with data A | 2887.5 against 1680: 72. 90 against 60: 50 |
| U.18 | 33 | `formatLength` | 0 "0 min", 21 "21 s", 2820 "47 min", 3599 and 3600 "1 h", 3900 "1 h 5 min", 9600 "2 h 40 min" |
| U.19 | 34 | Body weight | 20 and 400 allowed, outside refused and nothing changed; one row per day; averages over New Year |
| U.20 | 35 | `changeText` | every row of the table in section 11 of the spec; `better` only for more weight, equal weight with more reps, longer; `old` gives "the time before"; 140 lb against 135 lb: "5 lb more" |
| U.21 | 35 | `bestSet` | 60 × 10 beats 62.5 × 6; 60 × 15 counts like 12 reps in the estimate; equal: the first |
| U.22 | 36 | Percent | 1, 1, 1 gives whole numbers with the sum 100; 3, 12, 0 gives 20, 80, 0 |
| U.23 | 27 | `exerciseHistory` | newest first, limit 20, drop marked, no warm-up, deleted or open workout; an exercise twice in a workout: one entry |
| U.24 | 27 | `shortDay` | 2026-12-31 gives "31 Dec" |
| U.25 | 33 | Speed | `tests/later/big.test.ts` can be run by hand and passes; it is moved when its step says so |

## Static (`verify/step26-36.test.mjs`)
| # | Check | Pass when |
|---|---|---|
| S.1 | Files | every file of the steps exists, except `DaysCard.tsx`, which exists nowhere and is named nowhere |
| S.2 | Rules | no fixed colours, `any`, `@ts-ignore`, `expo-sqlite`, own SQL writes or `fetch` in screens; files under 250 lines; logic files import no React or Expo |
| S.3 | Core | `strength.ts`, `consistency.ts`, `statsRepo.ts` and `src/db` are unchanged |
| S.4 | Charts | only `components/charts/` imports `react-native-gifted-charts`; no animation, no gradient |
| S.5 | Words | no text on screen has the word "rest", an exclamation mark or "longer rest"; `danger` is used in none of the new files except for "Delete" |
| S.6 | Packages | none added |
| S.7 | One write | "Use" makes exactly one `write` call |
| S.8 | Vibration | a record uses `NotificationFeedbackType.Success` instead of the normal one, not both |
| S.9 | Dates | no `new Date('YYYY-MM-DD')` and no own week maths; only `weekStart` and `addDays` |
| S.10 | Check | `npm run check`: no type error, only the known failure |

## Data for the emulator
`M0` = Monday of this week, `M1` the Monday before, and so on. With Mondays the numbers are right on every day of the
week. Goal 3, range 10 to 20, step 2.5 kg, unit kg. All sets ticked. × = weight × reps.

**A, main data**
| ID | Day | Workout | Minutes | Sets | Best 1RM | Volume |
|---|---|---|---|---|---|---|
| `a4` | M4 | Push | 60 | Bench press 60 × 8, 60 × 8, 60 × 8 | 60 × (1 + 8/30) = 76 | 1,440 |
| `a3` | M3 | Push | 60 | 60 × 10, 60 × 9, 60 × 8 | 80 | 1,620 |
| `a2` | M2 | Push | 60 | 60 × 12, 60 × 12, 60 × 12 | 84 | 2,160 |
| `a1` | M1 | Push | 60 | 62.5 × 8, 62.5 × 8, 62.5 × 8 | 79.17 | 1,500 |
| `a0` | M0, 08:00 | Push | 60 | 62.5 × 10, 62.5 × 9, 62.5 × 8 | 83.33 | 1,687.5 |
| `legs` | M0, 10:00 | Legs | 30 | Squat 80 × 5, 80 × 5, 80 × 5 | 93.33 | 1,200 |

Worked out: volume this week 2,887.5, usual (1,440 + 1,620 + 2,160 + 1,500) / 4 = 1,680, so +72 %. Time 90 min against 60,
so +50 %. Last 4 weeks (from a3 on, a4 is always out): 15 sets, 3 with 5 reps = 20 %, 12 with 6 to 12 = 80 %.
Early on a Monday the times of `a0` and `legs` are squeezed by `dated`; if 90 minutes are not over yet, run later.

**B, target:** one workout on M1, no routine.
| Place | Exercise | Sets | Expected |
|---|---|---|---|
| 1 | Bench press | 60 × 12, 60 × 12, 60 × 12, drop 40 × 12 | Try 62.5 kg × 8 / All sets had 12 reps last time |
| 2 | Squat | 100 × 9, 100 × 8, 80 × 12 | Try 100 kg × 9 / One rep more than your weakest set |
| 3 | Barbell row | 60 × 8, 60 × 6 | Try 60 kg × 8 / Last time a set had fewer than 8 |
| 4 | Overhead press | 40 × 12, 40 × 12, 35 × 12 | Try 40 kg × 12 in every set / One set was lighter last time |
| 5 | Pull-up | 0 × 8 | no strip |
| 6 | Plank | 45 s | no strip |

**C, without weights**
| Day | Pull-up | Dip | Plank |
|---|---|---|---|
| M2 | 0 × 8, 0 × 7 | - | 45 s, 40 s |
| M1 | 0 × 9, 0 × 8 | -20 × 8 | 60 s, 45 s |
| M0 | 0 × 10, 0 × 8 | -10 × 8 | 75 s, 60 s |

**D, 50 workouts:** Bench press 60 × 8 once, 30 min each: 3 in each of the weeks M1 to M16, 2 on M0. 16 × 3 + 2 = 50.

## On the emulator (`verify/step26-36.device.mjs`)
| # | Data | Check | Pass when |
|---|---|---|---|
| 26.1 | - | `steeldeck://chart-test` | 0 points "Not enough data yet"; 1, 2, 30 and 200 are drawn; no error |
| 26.2 | - | Tap at the left and right end of the 30 points | `-label` and `-value` change to the first and back to the last |
| 27.1 | A | Bench press page | `ex-e1rm-value` "83.3 kg", `ex-top-value` "62.5 kg", `ex-volume-value` "1,688 kg"; "3 months" is chosen |
| 27.2 | A | By hand | a tap on the first point of `ex-e1rm` shows "76 kg" and the day of M4 |
| 27.3 | A + a workout 400 days ago, 50 × 8 | Period | first point: 3 months and 1 year "76 kg", All "63.3 kg" |
| 27.4 | only that old workout | Empty period | "No workouts with this exercise in the last 3 months."; with "All" the chart |
| 27.5 | A | History | "5 workouts", newest first; `ex-history-a0` has "62.5 × 10, 62.5 × 9, 62.5 × 8"; a tap opens it; Back returns |
| 27.6 | D | Long history | "Last 20 of 50 workouts", 20 rows |
| 27.7 | C | Other types | Pull-up "10 reps", total "18 reps", no `ex-added`; Dip `ex-added-value` "-10 kg"; Plank "1:15" |
| 27.8 | A | Info, never done | the button opens the sentence; Leg press shows "Not done yet" and no chart |
| 27.9 | A, lb | Unit | "183.7 lb", "137.79 lb", "3,720 lb" |
| 27.10 | A | Open workout | Repeat `a0`, tick one set: the page still shows 5 workouts and 83.3 kg |
| 29.1 | A | Tables | `ex-best-8` "62.5 kg" with the day of M1, `ex-best-10` 62.5 with M0, `ex-best-12` "60 kg" with M2 |
| 29.2 | A | Records | 4 rows: 62.5 × 10 "Most reps with this weight"; 62.5 × 8 "Heaviest weight"; 60 × 12 and 60 × 10 "Best estimated 1RM, Most reps with this weight" |
| 29.3 | A | While training | Repeat `a0`. Tick set 1 (62.5 × 10): no trophy. Set 2 to 11 reps, tick: `e1-s2-record` at once. Untick: gone. Tick: back |
| 29.4 | A | Equal set | then set 3 also 11, tick: no trophy on set 3, still on set 2 |
| 29.5 | A | Warm-up | set 2 becomes a warm-up: its trophy goes (and set 3 gets it) |
| 29.6 | A | Summary | from 29.3: untick 3, finish: "New record: Bench press 62.5 kg × 11". Without a record there is no `summary-record` |
| 29.7 | - | First workout ever | 60 × 8, then 62.5 × 6: no trophy, no sentence, "First time" |
| 29.8 | C | Pull-up | Records: 10 reps and 9 reps, both "Most reps"; no "Best weights". Dip: "Least help" |
| 30.1 | B | W8.1, texts | Repeat: the four strips exactly as in the table; none at 5 and 6; `e1-range` "8-12 reps" |
| 30.2 | B | W8.1, nothing before "Use" | the sets on disk equal last time until "Use" |
| 30.3 | B | "Use" | on disk: Bench press 3 times 62.5 × 8, drop still 40 × 12. Squat 100 × 9, 100 × 9, 80 × 12. Overhead press 3 times 40 × 12 |
| 30.4 | B | After "Use" | the button is gone, the text stays; a tap on "last time" of set 1 gives 60 × 12 back, and the button |
| 30.5 | B | First tick | the strip goes; after unticking it is back. Ticking only the drop set leaves it |
| 30.6 | B | Typed text | type 70 into the weight of set 1, then "Use" with the keyboard open: 62.5 on disk and in the field |
| 30.7 | B | Routine 5 to 6 reps with Bench press | `e1-range` "5-6 reps", "Try 62.5 kg × 5", "All sets had 6 or more reps last time" |
| 30.8 | B | Old workout in "Edit" | no strip |
| 30.9 | 100 × 5 on M10; 95 × 5 on M1, M2, M3, M4 | Stalled | the sentence of the spec; not with A |
| 31.1 | A | Five rows | Back, Biceps, Forearms, Calves, Core, each "0 of 10"; "This week so far" |
| 31.2 | A | All | "Show all 11"; then Shoulders, Triceps, Hamstrings, Glutes "1.5 of 10", Chest, Quads "3 of 10"; "Show 5" goes back |
| 31.3 | A | Weeks | back: "Last week", Chest 3, Quads 0. Back to M4: the arrow before is off. In this week the arrow after is off |
| 31.4 | A | Range 2 to 2 in Settings | Chest "3 high", Triceps "1.5 of 2". Range 3 to 20: Chest "3" |
| 31.5 | A | Muscle page | Chest: `muscle-weeks-value` "3 sets", Bench press "3 sets". Triceps: "1.5 sets". A tap opens Bench press |
| 31.6 | A | Settings | the hint "The target range in Progress. 10 to 20 is a common rule of thumb." |
| 32.1 | A | Ring | spoken "2 of 3 workouts this week", "1 more to reach your goal", no streak line |
| 32.2 | A | 12 weeks | `week-bar-0` to `-6` 0, `-7` to `-10` 1, `-11` 2 |
| 32.3 | A, goal 1 | Goal | "Goal reached", ring 2, "5 weeks in a row" |
| 32.4 | A | W8.2, same number | workouts on M0 in the calendar = ring = last bar = 2. Delete `legs`: all 1. First tab: see "Not tested" |
| 33.1 | none | W8.3, 0 workouts | "Your progress starts here" with its text, ring "0 of 3 workouts this week", body weight row; no other block |
| 33.2 | `a0` only | 1 workout | ring 1, "2 more to reach your goal", "Two more workouts with the same exercise and you see a line here.", "1,688 kg", "1 h", "Your usual week shows after 4 weeks.", no percent |
| 33.3 | `a1`, `a0` | 2 with the same exercise | "One more workout with the same exercise and you see a line here." |
| 33.4 | 3 on M0: Bench press, Squat, Plank | 3 workouts | "Goal reached"; the "Two more" sentence. With `a2`, `a1`, `a0`: a row for Bench press and no sentence |
| 33.5 | D | 50 workouts | ring 2, "16 weeks in a row", bars 3 (11 times) and 2; Bench press "76 kg", "No change"; "960 kg" "-33 %", "1 h" "-33 %" |
| 33.6 | A | Numbers | Bench press "83.3 kg", "+7.3 kg estimated", no row for Squat; "2,888 kg" "+72 %"; "1 h 30 min" "+50 %" |
| 33.7 | A | Order | from top: week, strength, muscles, usual week, ranges, body weight |
| 33.8 | C | Strength without weights | Plank "1:15" "+0:30", Pull-up "10 reps" "+2 reps"; no Dip; "0 kg" without a second line |
| 33.9 | A, lb | Unit | "183.7 lb", "+16.1 lb estimated", "6,366 lb", still "+72 %" |
| 33.10 | `a4`, 20 weeks older | Only old | ring 0, "Do an exercise three times in 90 days and you see a line here.", "No workouts in the 4 weeks before." |
| 33.11 | A + open workout | Open | ring stays 2. One ticked Bench press set: Chest 4 |
| 33.12 | 600 workouts, 24 sets each | Speed | from the tap on the tab to `week-ring` under 1.5 s in the debug app (a guess; write down the time). A tick in a workout is not slower than before |
| 34.1 | none | First entry | row "Add"; "No entries yet"; save 75: list "75 kg", chart one dot, row on Progress "75 kg" |
| 34.2 | 74 kg yesterday | Average | save 75: `bw-chart-value` "74.5 kg"; the list shows 74 and 75 |
| 34.3 | " | Same day | save "75,5": one row for today on disk, 75.5; average "74.8 kg" (74.75) |
| 34.4 | " | Refused | 19, 401, empty: the message, nothing changed on disk |
| 34.5 | " | Delete | "Cancel" keeps it; "Delete" marks the row as deleted, 74 kg is left; saving today brings the same row back |
| 34.6 | 75 kg today, lb | Unit | "165.35 lb"; 40 gives "Enter a weight from 45 to 881 lb" |
| 35.1 | A | Summary | Repeat `a0`, set 2 to 11 reps, tick 1 and 2, finish: "Bench press · 62.5 kg × 11", "One rep more than last time" |
| 35.2 | A | Old workouts | `a0` "2 reps more than the time before"; `a1` "2.5 kg more, 4 reps fewer than the time before"; `a4` and `legs` "First time". Not in "Edit" |
| 35.3 | C | Other types | M0: Pull-up "One rep more ...", Dip "10 kg less help ...", Plank "15 s longer than the time before" |
| 35.4 | A | Deleted before | delete `a1`: `a0` compares with `a2` (60 × 12): "2.5 kg more, 2 reps fewer than the time before" |
| 36.1 | A | Ranges | "20 %", "80 %", "0 %" |
| 36.2 | C | None | no `ranges` |
| N.1 | A | Edit an old workout | `a0` set 1 to 65 × 10 (86.67): page and Progress "86.7 kg", "+10.7 kg estimated" |
| N.2 | A | Backup | backup with body weights, restore on an empty database: same numbers on Progress |
| R.1 | A | The word "rest" | on none of the new or changed screens, as a word, any case |
| B.1 | A | Targets | every button and row that can be tapped is at least 48 dp high: chips, arrows, "Use", "Show all 11", info, rows, delete |
| E.1 | all | Log | no fatal error, no red screen, no new warning about keys or nested buttons |

## Looked at by a person, light and dark
Each at 411 × 914 and 360 × 640; L.1 and L.4 also with text scale 1.3 (nothing cut) and 2.0 (still usable).

| # | Screen | Pass when |
|---|---|---|
| L.1 | Progress with A, top and bottom | order and look as in the design file; numbers on all 12 bars can be read; "less" is dim, nothing is red; the week is seen without scrolling |
| L.2 | Progress with 0, 1, 3 and 50 workouts | never blank, no empty card, no gap |
| L.3 | `chart-test` | all cases readable, nothing cut off at the right |
| L.4 | Open workout with B | strip, "Use" and the set fields; trophy beside the tick; names not cut |
| L.5 | Exercise page with A and with C | charts, tables, history |
| L.6 | Summary with and without a record | no gap without one |
| L.7 | Muscle page, body weight with 0, 1 and 40 entries | readable; only one solid button |
| L.8 | TalkBack labels (read from the screen dump) | ring, strength row, muscle row, "Use" and charts say the texts of the spec |

## Older checks that must change
- `step10-19.device.mjs`: "60 x 8", "62.5 x 6" and "65 x 5" get the ×, and "Best set" becomes "Bench press · 65 kg × 5".
- Every check that compares `statsRepo.ts` or `strength.ts` with the plan stays as it is.
- "Repeat" in checks of steps 10 to 25 may now show a strip; `e1-s1-...` keep their names.

## Not tested, and why
- W8.2 for the first tab: the ring there belongs to W5. Until then ring, last bar and calendar are compared.
- The vibration: only read in the code (S.8). A person can feel it on a phone.
- iPhone; the tag `v0.3`; both phones: the owner.
