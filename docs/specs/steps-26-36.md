# Product spec, steps 26 to 36: progress and analytics

Written 2027-01-02, before the screens. Sources: the step files 26 to 36 and `Ironbook-plan/docs/5-ux-prd.md`
(sections 2, 4, R22, W8, R30). Where they differ, the PRD wins; each difference is decided here once.
This file owns behaviour, texts and testIDs. Look and sizes: `steps-26-36-design.md`. Checks:
`docs/test-plans/steps-26-36.md`.

## 1. Rules for all steps

| Topic | Rule |
|---|---|
| Counted set | Ticked, not a warm-up, nothing above it deleted. Drop sets count everywhere, except in the target of step 30 |
| Open workout | Not in the charts, records list and history of an exercise, nor in the ring, weeks, strength, volume and time. Its ticked sets **do** count at once in "Muscles" and "Rep ranges" (the definition of `weeklyMuscleSets` and `recentSets`) |
| How to leave it out | The screen drops the sets whose `workoutId` is `activeWorkoutId(db)`. `doneSets` stays as it is |
| Week | Monday to Sunday, by `local_date`, only with `weekStart` and `addDays`. Mon 28 Dec 2026 to Sun 3 Jan 2027 is one week |
| Today | Read again when a screen gets the focus and when the app comes to the front. A tab that stayed open over midnight must not show yesterday's week |
| Weights | `formatWeight`, in the unit of the settings. Volume: `formatVolume`. Estimated 1RM: at most **one** decimal ("83.3 kg", "76 kg") |
| Differences | Calculated from the two numbers as shown, so that they add up on screen: 83.3 - 76 = "+7.3 kg". Also in lb |
| Sign | "60 kg × 8" with the real ×, spoken "60 kilograms, 8 reps". `describe` and the "last time" column change from x to ×, so that one screen never has both |
| Less | `textDim`, never red, no arrow down, no warning. Nothing says "only", "missed" or "you should" |
| Words | No "rest" in any sense on any screen. No exclamation mark, confetti, badge or pop-up |
| Time | Training time: `formatLength` ("47 min", "1 h 5 min", "1 h", "21 s", "0 min"), new in `format/length.ts`; rounds to minutes first, so 3,599 s is "1 h". Holds (plank) keep `formatDuration` ("1:15"), as in the set rows: minutes would hide progress |
| Data changed | Every screen updates by itself after an edit or a delete of an old workout |

**Not built, so not used here:** folding, Undo, "Next up" and ring on the first tab, bar above the keyboard, swap,
"Last time" block and notes on the exercise page, the other rules of the good sentence, new order of the summary.
From W2 we take only what W8 needs: `WeekRing` and the four new colours.

## 2. Step 26: chart components

| Topic | Behaviour |
|---|---|
| Header | Title, latest value, and the label of that value below it |
| Tap | Anywhere in the plot takes the nearest point or bar and shows its label and value. It stays until another tap. New data: back to the latest |
| 0 points | Title and "Not enough data yet", no axis |
| 1 point | One dot in the middle |
| Axis | Line: starts below the smallest value, never below 0 unless a value is negative. Bars: from 0. At most 3 grid lines, 6 labels; the newest point always has a label |
| Equal or negative values | Equal: flat line in the middle. Negative (help from a machine, -20 kg): the line works |
| Spoken | Title and latest value: "Estimated 1RM, 83.3 kg" |

Label of a point: "31 Dec". If first and last shown point are more than 365 days apart: "Dec '26".

| Changed against the step | Why |
|---|---|
| Optional `testID` on both cards, which makes `<id>`, `<id>-value`, `<id>-label`, `<id>-plot` | Checks |
| Nearest point, not the exact one | 200 points are too small to hit |
| Link is `steeldeck://chart-test` | Name of the app |
| `DaysCard` is not built, and goes if it exists (also from `chart-test`) | See step 32 |

## 3. Step 27: charts of one exercise. "Am I getting stronger?"

Order on the page: name, muscles, [note of step 30], period, charts, [Best weights, Records of step 29], History. "Edit"
stays the button at the bottom.

| Tracking | Charts |
|---|---|
| `weight_reps` | line "Estimated 1RM" (workouts without an estimate left out), line "Heaviest set", bars "Volume" |
| `bodyweight_reps` | line "Best reps", bars "Total reps" ("10 reps", "1 rep"), line "Added weight" only if a top weight in the period is not 0 ("+5 kg", "-20 kg") |
| `duration` | line "Longest time" ("1:15") |

| Topic | Text or rule |
|---|---|
| Period | Chips "3 months" (chosen at first), "1 year", "All". From `today - 90`, `today - 365`, or everything; the first day counts. Only for the charts |
| Nothing in the period | In place of the charts: "No workouts with this exercise in the last 3 months." / "... in the last year." The chips stay |
| Never done | No chips, charts, tables or history. "Not done yet" / "Your sets appear here after the first workout with it." |
| Info button | Beside "Estimated 1RM", spoken "About estimated 1RM". Opens "Estimated 1RM" / "The most you could probably lift once, calculated from your best set with up to 12 reps." with "OK" |
| Only sets above 12 reps | "Estimated 1RM" says "Not enough data yet"; the other two are normal |
| History | Heading "History", beside it "5 workouts" or "1 workout"; above 20: "Last 20 of 23 workouts". Newest first |
| History row | "Thu, 31 Dec 2026 · Push", below "62.5 × 10, 62.5 × 9, 40 × 12 (drop)". Opens the workout |
| Sets in a row | No unit. Bodyweight: "10 reps", "+5 × 8", "-20 × 8". Time: "1:15, 1:00". Weight exercise without a weight: "10 reps" |
| Twice in one workout | One point and one row, all sets in order |

| Conflict | Decision |
|---|---|
| Section 8 of the PRD: "History list comes first" | That is about the order of **building** (R16 before the charts). On the page R16 puts charts above "History", so they are above it here too |
| R16: "Show 20 more", notes, "Last time", new header | Left out (W4). "Last 20 of 23" keeps the list honest |
| `formatDuration` or `formatLength` for holds | `formatDuration`, see section 1 |

The "(drop)" needs the type of the set: a new query `exerciseHistory` in `repo/overviewRepo.ts`. `doneSets` is not changed.

## 4. Step 28: records, the logic

As in the step; `tests/records.test.ts` decides. One more function in the same file, because the raw timeline would
say untrue things on a screen:

`shownRecords(sets, tracking)`: the events of `recordTimeline` without
1. events in the **first workout** with the exercise. 60 × 8 and then 62.5 × 6 on the first day is a start, no record;
2. for `bodyweight_reps`: the kind `e1rm` (the body is not in the number). No kind left: no event;
3. everything for `duration` (the logic has no records for time).

Drop sets count for records.

## 5. Step 29: records on screen

| Place | Behaviour |
|---|---|
| Exercise, "Best weights" | `weight_reps` only. One row per entry of `repMaxTable`: "8 reps", "62.5 kg", "Mon, 21 Dec 2026". Weight 0: row left out; no row left: no section. Below the heading: "Best weight for at least this many reps" |
| Exercise, "Records" | `weight_reps` and `bodyweight_reps`. Newest first, at most 20. Row: "62.5 kg × 10", date, names of the kinds with commas. None: no section |
| Names | `weight` "Heaviest weight" (bodyweight: "Most added weight"; below 0: "Least help"), `e1rm` "Best estimated 1RM", `reps_at_weight` "Most reps with this weight" (weight 0: "Most reps") |
| Row of a set | Trophy, spoken "New record". Goes at once when the tick goes, or when new numbers are no record. Stays when a later set beats it |
| Same numbers twice | Only the first of two equal sets gets the trophy. The card walks through its sets in order and uses each event once |
| Warm-up | Never |
| Correcting an old workout | Trophies for what was a record **then**. None in the reading view (W6) |
| Vibration | A tick that makes a record: `Success` in place of the normal one, never both. Only in the open workout |
| Summary | One sentence below the name, if there is a record; else no box and no gap |

Sentence (rule 2 of R22; the step's "2 new records" counted sets, the PRD counts **exercises**):

| Exercises with a record | Text |
|---|---|
| 1 | New record: Bench press 62.5 kg × 11 |
| 2 | 2 new records: Bench press and Dip |
| 3 | 3 new records: Bench press, Dip and Squat |
| 4 or more | 5 new records: Bench press, Dip and 3 more |

Order as in the workout. With several record sets of one exercise the heaviest is named, then the one with more reps.
Bodyweight: "Pull-up 10 reps", "Dip +5 kg × 8".

The step shows records only for weight exercises. The PRD's own example has Dip, and a trophy must be found again later,
so bodyweight exercises are included. Known limit: an exercise that stands twice in one workout can show a trophy on both cards.

## 6. Step 30: target for today. "What should I do today?"

| Case | Line 1 | Line 2 |
|---|---|---|
| all working sets at or above the top of the range | Try 62.5 kg × 8 | All sets had 12 reps last time |
| same, and a set had more | Try 62.5 kg × 8 | All sets had 12 or more reps last time |
| one more rep | Try 60 kg × 9 | One rep more than your weakest set |
| below the range | Try 60 kg × 8 | Last time a set had fewer than 8 |
| top weight done, one set lighter | Try 60 kg × 12 in every set | One set was lighter last time |
| same, several lighter | Try 60 kg × 12 in every set | Some sets were lighter last time |

| Topic | Rule |
|---|---|
| Where | Card of a `weight_reps` exercise in the **open** workout. Never in an old workout, never for bodyweight or time |
| Visible while | last time exists, its top weight is above 0, no working set is ticked, at least one working set is open. A ticked warm-up or drop set does not hide it. Untick the only ticked working set: it is back |
| Range | From the routine of the workout if that exists, contains the exercise and has both numbers; else 8 to 12. Shown as "8-12 reps" under the name on every `weight_reps` card of the open workout |
| Step | "Weight step" of the settings; in lb a 5 lb step gives 140 lb after 135 lb |
| Before "Use" | No field changes |
| "Use" | One `write`. Weight and reps go into every **open working** set whose partner of last time had the top weight. Partner: same place among the working sets; a set beyond last time takes the last one. In the "in every set" cases: into **all** open working sets. Warm-ups, drop sets, ticked and lighter sets stay |
| Typed but not saved | "Use" wins in the sets that it fills. Typed text in other sets is kept and saved |
| After "Use" | The lines stay, the button goes as soon as all those sets have these numbers. It is back if one is changed |
| Taking it back | No Undo yet (W3). A tap on "last time" in a row brings the old numbers, as today |
| First tick | The strip goes |
| Spoken | Button: "Use 62.5 kilograms, 8 reps" |

**Drop sets, without touching a copied test.** `strength.ts` and `doneSets` are not changed. `targetFor` stays as the step
and `target.test.ts` say (it gets no type of set). The screen gives the target its own query `targetSets(db, exerciseId,
workoutId)` in `repo/overviewRepo.ts`, with working sets only, and `targetText` makes the two lines. The fourth case
comes from `suggestNext` as "add_rep" with all top sets at the top of the range; `targetText` tells them apart.
So `strength.test.ts` passes as it is and `target.test.ts` is only moved up.
"Last time" is the newest finished workout before this one with a ticked working set.

| Conflict | Decision |
|---|---|
| Step: tap on the text fills the first open set. PRD: "Use" fills all | PRD |
| PRD: "lighter sets stay", but also "in every set" | In that case "Use" does what the line says: all working sets |
| PRD: one lighter set must not block more weight / the fourth case | Only drop sets are ignored. A lighter **working** set gives the fourth case |

**No progress for a while** (exercise page, below the muscles, if `isStalled`): "No new best in 6 weeks. Ideas: other reps,
one more set, or a lighter week." The step's "longer rest" is gone with the timer. Only `weight_reps`. Plain dim text.

## 7. Step 31: sets per muscle. "Do I train every muscle enough?"

| Topic | Rule |
|---|---|
| Heading | "Muscles", beside it the week: "This week so far", "Last week", older "Week of 14 Dec 2026" |
| Arrows | "Week before", "Week after" (spoken). After: off in this week. Before: off in the week of the first finished workout |
| Rows | 5 muscles, the fewest sets first (= furthest below the target), equal ones in the order of `MUSCLES`. Order follows the shown week |
| More | "Show all 11", then "Show 5". Stays when the week changes |
| Number | Below the range "4 of 10" (from `setsMin`), in it "12", above it "22 high". Halves as "7.5". Exactly `setsMin` and `setsMax` are in the range |
| Bar | `textDim` below the range, `accent` in and above it; range shaded. Scale to the larger of `setsMax × 1.25` and the largest of all 11 values |
| No sets | "0 of 10", empty bar |
| Spoken | "Back, 4 of 10 sets", "Chest, 12 sets, in the range", "Quads, 22 sets, above the range" |
| Settings | Below "Sets per muscle and week": "The target range in Progress. 10 to 20 is a common rule of thumb." |

**Muscle page** `/muscle/[name]?week=YYYY-MM-DD`, opened by a row:

| Topic | Rule |
|---|---|
| Header | Title of the screen "Muscle", name as title: "Chest" |
| Chart | `BarCard` "Sets per week", the 8 weeks that end with the chosen one, this one strong, line at `setsMin`. Label = Monday, "28 Dec" |
| List | Same words for the week as heading; exercises with "3 sets", "1.5 sets", "1 set"; most first, then by name. The sum is the number of the card. A tap opens the exercise |
| Empty week | "No sets for this muscle in this week" |
| No week or a broken one in the link | This week. Unknown muscle: "Muscle not found" |

Changed: 5 rows instead of 11, and the texts (PRD). "high" stays from the step, as a word and not as a colour.

## 8. Step 32: consistency. "Am I consistent?"

The first block of Progress, heading "This week".

| Part | Text |
|---|---|
| Ring | Finished workouts of this week in the middle; segments = weekly goal. More than the goal: full, real number. Spoken "2 of 3 workouts this week", goal 1: "0 of 1 workout this week" |
| Line 1 | Below the goal "1 more to reach your goal" (2, 3, ...). From the goal on "Goal reached" |
| Line 2 | From 2 on: "5 weeks in a row" (`weekStreak`, dates of 3 years). With 0 or 1: no line |
| 12 weeks | "Last 12 weeks": one bar per week, oldest left, this week last and strong, **number above every bar** (also 0), dashed line at the goal |

| Changed | Why |
|---|---|
| No `DaysCard` (26 weeks of squares) | PRD, A4: repeats the calendar |
| Small bars with numbers instead of the 180 high `BarCard` | PRD drawing, "every bar has its number" |
| "2 of 3 workouts" is no text of its own | The ring says it |

The streak uses today's goal for old weeks too. This week never breaks it. The same number of workouts must stand in the
ring, the last bar and the calendar of the history. The first tab gets its ring with W5.

## 9. Step 33: the Progress tab

Order: **This week**, **Strength**, **Muscles**, **This week so far, against your usual week**, **Rep ranges** (step 36), **Body weight**.

### Strength, "last 90 days"
| Topic | Rule |
|---|---|
| Which | `topExercises(db, today - 90, 10)`; of these the first 5 that have at least 3 points in the 90 days |
| `weight_reps` | Latest estimated 1RM, change "+7.3 kg estimated" from the first to the latest point of the 90 days |
| `bodyweight_reps` | Best reps of the workout: "10 reps", "+2 reps". If the top weight changed in the 90 days: added weight, "+5 kg" and "+5 kg" |
| `duration` | Longest time: "1:15", "+0:30" |
| Less, equal | "-2 kg estimated" dim; "No change" |
| Small line | All points of the 90 days |
| Tap | Opens the exercise |
| Spoken | "Bench press, 83.3 kilograms, 7.3 kilograms more in 90 days, estimated" |

No exercise has 3 points: one sentence, by the most points that any exercise has.

| Most points | Text |
|---|---|
| 1 | Two more workouts with the same exercise and you see a line here. |
| 2 | One more workout with the same exercise and you see a line here. |
| 0 (only old workouts) | Do an exercise three times in 90 days and you see a line here. |

The PRD says "with 1 to 3 workouts: two more". After two workouts with bench press that is untrue, after three there is a line.

### This week so far, against your usual week
| Topic | Rule |
|---|---|
| Numbers | "Volume" and "Time" of the finished workouts of this week |
| Change | `compareWeek`: "+12 %", "-5 %" (dim), "0 %". No colour for more |
| First weeks | If the first finished workout is later than the Monday 4 weeks before this week's: no percent, but once "Your usual week shows after 4 weeks." Else the second week would say "+300 %" |
| Long break | Average of volume and time both 0: once "No workouts in the 4 weeks before." Only the volume 0 (bodyweight): that number has no second line |

Heading: the PRD says "This week against your usual week". "so far" is added, because on a Tuesday the percent is always low.

### By number of workouts
| Workouts | Screen |
|---|---|
| 0 | Grey ring, "Your progress starts here" / "Finish a workout to fill the first part of your ring." No other block, but the body weight row stays: it needs no workout. Also while the first workout is open, and after all were deleted |
| 1 | Ring 1, goal 3: "2 more to reach your goal"; strength sentence; muscles; volume and time with "Your usual week shows after 4 weeks." |
| 3 | The same; with 3 times the same exercise its row |
| 50 | Everything |
| Only old ones | Ring 0, "3 more to reach your goal", old bars, strength sentence for 0, muscles "0 of 10" |

No loading sign and no blank moment. The tab opens without a noticeable delay with 600 workouts.

## 10. Step 34: body weight

| Place | Behaviour |
|---|---|
| Row on Progress, last | "Body weight", right the newest entry "75 kg"; without entries "Add" |
| Title, field | "Body weight"; field "Today, in kg" (or lb), filled with today's entry if there is one; button "Save" |
| Save | Accepts "74,5". Same day again: replaces. Keyboard closes, field shows the value |
| Error | At the field, nothing stored: "Enter a weight from 20 to 400 kg" / "Enter a weight from 45 to 881 lb". Also for empty and letters |
| Chart | `LineCard` "7-day average", entries of the last 365 days, one decimal. Below it: "Single days jump up and down. The average shows the trend." |
| List | "Entries", newest first, "Sat, 2 Jan 2027" and "75 kg". 30, then "Show 30 more" |
| Delete | Asks "Delete this entry?" / "Sat, 2 Jan 2027, 75 kg" with "Cancel" and "Delete". The PRD wants fewer questions, but only together with Undo, which is not built |
| Empty | "No entries yet" / "Save your weight of today to start the line." |
| After midnight | Today is the new day |

Left out: an entry for an earlier day, a target weight, any word on whether a change is good. Entries are in the backup
file, but the reminder counts only workouts, as before.

## 11. Step 35: compare with last time

Two lines per exercise on the summary: "Bench press · 62.5 kg × 11" and the change in words.

| Case (best set now, best set of the workout before with this exercise) | Line 2 |
|---|---|
| no workout before | First time |
| equal | Same as last time |
| weight | 2.5 kg more than last time / 2.5 kg less than last time |
| reps | One rep more than last time / 2 reps more than last time / One rep fewer ... / 2 reps fewer ... |
| both | 2.5 kg more, 4 reps fewer than last time |
| help from a machine, both weights 0 or below and not equal | 10 kg less help than last time / 10 kg more help than last time |
| time | 15 s longer than last time / 15 s shorter than last time; from 60 s on "1:15 longer" |
| only warm-ups now | "Bench press" / Only warm-up sets |

| Topic | Rule |
|---|---|
| Better | Text in the normal colour: more weight, or equal weight and more reps, or longer. Everything else dim |
| Best set | As today in `WorkoutBestSets`: by estimated 1RM, then weight, then reps; bodyweight by weight, then reps. The function moves to `analytics/bestSet.ts` |
| Before | `compareWithBefore` gives the workout directly before this one. Never a newer one |
| Old workout, reading view | The same line under the name of each exercise, with "than the time before" / "Same as the time before" ("last time" would be wrong there). Not while editing |
| Workout before deleted | The next older one counts |

The step wanted "Volume +120 kg, 1RM +2.1 kg". The PRD wants words; volume and 1RM stand on the exercise page.
`volumeDiffKg` and `e1rmDiffKg` are still built and tested, but not shown. The rest of the summary stays as it is (W6).

## 12. Step 36: rep ranges

| Topic | Rule |
|---|---|
| Card | "Rep ranges", "last 4 weeks" = today and the 27 days before, all `weight_reps` exercises |
| Parts | "1-5 reps", "6-12 reps", "13+ reps", each with "20 %". Whole numbers that add up to 100. An empty part says "0 %" and has no piece in the bar |
| None | No card and no gap |

The tag `v0.3` and both phones belong to the owner.

## 13. testIDs

| Screen | IDs |
|---|---|
| Every chart | `<id>`, `<id>-value`, `<id>-label`, `<id>-plot` |
| Exercise | `ex-period-3m`, `ex-period-1y`, `ex-period-all`, `ex-no-period`, `ex-empty`, `ex-stalled`, `ex-info-e1rm`; charts `ex-e1rm`, `ex-top`, `ex-volume`, `ex-best-reps`, `ex-total-reps`, `ex-added`, `ex-longest`; `ex-best-1` to `ex-best-12` (reps), `ex-record-1` (newest) and on, `ex-history-count`, `ex-history-<workout id>` |
| Workout | `e1-range`, `e1-target`, `e1-target-title`, `e1-target-detail`, `e1-target-use`, `e1-s1-record` |
| Summary | `summary-record`, `summary-e1-best`, `summary-e1-change` (number = place) |
| Old workout | `done-e1-change` |
| Progress | `progress-empty`, `week-ring`, `week-goal`, `week-streak`, `week-bar-0` (oldest) to `week-bar-11`; `strength-hint`, `strength-<exercise id>` with `-value`, `-change`, `-line`; `muscles-week`, `muscles-prev`, `muscles-next`, `muscles-all`, `muscle-<name>`, `muscle-<name>-sets`; `usual-volume`, `usual-volume-change`, `usual-time`, `usual-time-change`, `usual-hint`; `ranges`, `ranges-low`, `ranges-middle`, `ranges-high`; `body-weight-row` |
| Muscle | `muscle-weeks` (chart), `muscle-week`, `muscle-ex-<exercise id>`, `muscle-none` |
| Body weight | `bw-input`, `bw-save`, `bw-chart`, `bw-empty`, `bw-<date>`, `bw-<date>-delete`, `bw-more` |

`week-bar-<n>` contains its number as text. An ID stands on an element that is missing when the part is not shown.

## 14. Functions that the unit checks use

| File (no React) | Function |
|---|---|
| `analytics/records.ts` | `shownRecords(sets: DoneSet[], tracking: Tracking): RecordEvent[]` |
| `analytics/bestSet.ts` | `bestSet(sets, tracking)`, moved from `WorkoutBestSets.tsx` |
| `analytics/summaryText.ts` | `recordText(list: { name: string; tracking: Tracking; events: RecordEvent[] }[], unit): string \| null`; `changeText(now, before \| null, tracking, unit, old?: boolean): { text: string; better: boolean }` (`now`, `before` = best sets) |
| `analytics/progress.ts` | `goalText(count, goal)`, `strengthHint(most)`, `strengthRow(points, tracking, unit): { value: string; change: string; less: boolean } \| null`, `muscleRows(sets: Map<string, number>)` in order, `muscleText(sets, min, max)`, `hasUsualWeek(firstDate, today)` |
| `analytics/target.ts` | `targetText(...)`, already built |
| `repo/overviewRepo.ts` | `targetSets` (built), `exerciseHistory(db, exerciseId, limit)`, `muscleExercises(db, muscle, monday): { id; name; sets }[]` |
| `format/length.ts`, `format/date.ts` | `formatLength(seconds)`, `shortDay(localDate)` |

Logic files import with relative paths and `.ts`, as `AGENTS.md` says.

## 15. For `docs/platform-notes.md` (whoever builds it)
Deviations from the plan to log: no `DaysCard`; own query for the target; records also for bodyweight and not in the first
workout; "x" became "×"; `testID` on the charts; comparison in words; percent only after 4 weeks.
