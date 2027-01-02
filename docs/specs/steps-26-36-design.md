# Design: progress and analytics (steps 26 to 36)

Look, sizes and accessibility. Behaviour, exact texts and testIDs are in `steps-26-36.md`; if a text differs, that file wins. Where a step file and the PRD (`5-ux-prd.md`) differ, the PRD is followed here.
All sizes are in dp. Nobody has seen these designs on a phone yet.

**Contents:** 1 LineCard and BarCard · 2 Rules for all pieces · 3 Contrast · 4 Exercise screen · 5 Trophy in a set row · 6 Target strip · 7 Progress tab · 8 WeekRing and 12 weeks · 9 Strength · 10 MuscleCard · 11 Muscle screen · 12 Week against usual week · 13 Rep ranges · 14 Body weight · 15 Summary and old workout · 16 DaysCard · 17 Where the PRD or a step doesn't work

Width used everywhere: `360 - 2 x 16 (Screen) = 328` for a card, `328 - 2 x 16 (padding) - 2 x 1 (border) = 294` inside it.

---

## 1. LineCard and BarCard (step 26)

`components/charts/` has a first version (`ChartFrame`, `LineCard`, `BarCard`, `scale.ts`). It fits this design. **To change or add is marked with [change].**

```
LineCard                                  BarCard with `line` and `highlight`
+--------------------------------------+  +--------------------------------------+
| Estimated 1RM (i)           82.5 kg  |  | Chest                        12 sets |
|                              31 Dec  |  |                            This week |
|                                      |  |                                      |
| 85 kg  ------------------------o---- |  | 20 ---------------------------------- |
|                          o--o-/    O |  |                                   ##  |
| 80 kg  ----------o--o--o/----------- |  | 10 - - ## - - - - ## - - - - ## - ## -|
|             o--o/                    |  |     ## ## ##  .  ## ##  ##  ## ## ##  |
| 75 kg  -o-------------------------- |  |  0 ---------------------------------- |
|         5 Oct     9 Nov      31 Dec  |  |     9 Nov     30 Nov       This week  |
+--------------------------------------+  +--------------------------------------+

0 points                                  1 point
| Estimated 1RM (i)                    |  | Estimated 1RM (i)            76 kg   |
| Not enough data yet                  |  |                             31 Dec   |
                                          | 80 kg ------------------------------ |
                                          | 75 kg --------------o--------------- |
                                          | 70 kg ------------------------------ |
                                          |                  31 Dec              |
```

### Sizes
| Part | Value |
|---|---|
| Card | `Card` as it is: padding 16, border 1, radius 12 |
| Title | `heading` 18/600, `text`, wraps, never cut |
| Value | 20/600 tabular, `text`, right |
| Label under the value | 14, `textDim`, right. Always there, so nothing jumps when a point is chosen |
| Header to chart | 12 |
| Chart | 180 high: 10 above the top grid line + 150 plot + 20 for the labels below |
| Axis texts | 12, `textDim`. Label row and axis width grow with the text scale up to 1.3 (row 26, chart 186) |
| Grid | 3 lines with the lowest one, solid 1, `border` |
| Line | 2, `accent`, straight pieces, no fill below |
| Dot | diameter 6, chosen 10, `accent`. Dots only if they are 10 or more apart; else only the chosen dot [change: and the newest] |
| Bar | 70 % of its column, at most 32 wide, top corners 3, from 0 |
| Dashed `line` | 1.5, dash 6, gap 4, `textDim` |

0 points: title and "Not enough data yet" (`body`, `textDim`), gap 4, no 180 high hole.
1 point: one dot, or one bar of 32, in the middle. No line.

### Colours of bars
- No bar has `highlight`: all are `accent`. One has: this one is `accent`, the others `outline`.
- A chosen bar is `accent`, the others `outline`. The header names it, so colour is not the only sign.

### Width
Axis column = longest text x 12 x 0.6 + 8.

| Axis text | Column | Plot | Column at 1.3 | Plot at 1.3 |
|---|---|---|---|---|
| `80 kg` (5) | 44 | 250 | 55 | 239 |
| `15,000 kg` (9) | 73 | 221 | 93 | 201 |
| `1,240.5 kg` (10) | 80 | 214 | 102 | 192 |

Worst normal case, plot 221:

| Number | Line: space between points, `(221 - 12) / (n - 1)` | Bar: column `221 / n`, bar 70 % |
|---|---|---|
| 2 | 209, dots | 110.5, bar 32 |
| 8 | 29.9, dots | 27.6, bar 19.3 |
| 12 | 19.0, dots | 18.4, bar 12.9 |
| 26 | 8.4, no dots | 8.5, bar 6.0 |
| 30 | 7.2, no dots | 7.4, bar 5.2 |
| 200 | 1.05, no dots | 1.1, bar 0.8 |

- Dots show up to 21 points (`209 / 20 = 10.5`).
- [change] If a column is under 4 wide (more than 55 bars), bars have no gap. At 200 bars they then are 1.1 wide, about 3 pixels, and read as one shape. No scrolling.
- Labels below: 46 wide (60 at 1.3). `221 / 46 = 4` labels, at 1.3 `201 / 60 = 3`. Never more than 6. The newest always has one. The first and last move inwards, so none is cut off.

### Header with long values and large text
| | Scale 1 | Scale 1.3 |
|---|---|---|
| "Estimated 1RM" 18/600 | 133 | 173 |
| info button | 48 | 48 |
| "1,240.5 kg" 20/600 | 98 | 128 |
| gap | 12 | 12 |
| Sum, of 294 | **291** | **361, too wide** |

[change] From a text scale above 1.15 the value and its label stand **below** the title, left. One rule for both cards, with and without info button.

### Touch
- The whole chart is **one** target, 294 x 180. A tap takes the nearest point or bar. No own target per point: 12 columns would be 18 wide.
- The chosen point shows its value and label in the header. [change] A tap on the chosen point again shows the newest. New data or another period does too.
- No dragging, as it would fight with the scrolling of the page.
- [change] `LineCard` gets an optional `info?: { label: string; onPress: () => void }`: icon `information-circle-outline`, 20, `textDim`, in a 48 x 48 target directly after the title. Vertical margin -12, so that the header doesn't grow.

### Screen reader
- Title: header. Info: button, "What is estimated 1RM?".
- Chart: adjustable, label "Estimated 1RM, 82.5 kg", value "31 Dec, 82.5 kg". Swipe up or down moves one point. So each of 200 points can be reached, also if it can't be hit by a finger.
- Grid, axis and labels are hidden from it.
- 0 points: "Estimated 1RM", "Not enough data yet".

### Dark
Only tokens, no extra rule. Pass the text and grid colours to the library, its defaults are black.

---

## 2. Rules for all pieces

**Tokens.** Needed new: `accentSoft`, `outline`, `ember`, `emberSoft`. They are in `theme.ts` with the PRD's values; no other new token is needed. No existing token, `Chip` or `Button` changes.

**Type.** `AppText` stays as it is: title 26/600, heading 18/600, body 16, small 13. New sizes, as local styles until W2: 20/600 tabular (numbers), 34/700 tabular (ring). "Small" below means `AppText variant="small"`; it grows to 14 with W2, and every width below has room for that unless it says otherwise.

**Colour jobs.** Blue: can be pressed, and data in charts. Green: this set is done. Ember: achieved (ring, reached week, trophy). Ember is never text and never a button. Less is `textDim`, never `danger`.

**Accent as text** only on a card, never on the page background: there it has 4.32 in light mode (needs 4.5). "Show all", "Edit" and "Use" therefore stand on `card`.

**Large text.** Text grows freely; nothing gets `numberOfLines` unless stated. `const large = useWindowDimensions().fontScale > 1.15` switches the layouts that say so below. At 2.0 pages must still work: rows wrap and grow, nothing has a fixed height.

**Targets** are at least 48 x 48. Rows that open something have `minHeight: 48`, full width, icon `chevron-forward` 18 in `textDim`, and pressed = opacity 0.7.

**No animation is used at all**: `isAnimated={false}`, no `animateOnDataChange`, no fade, no counting up. So reduce motion needs no extra case. The ring after a finish (PRD A3) belongs to step 38.

**Gaps.** Between cards 16 (`Screen`). Between a row's two lines 4. Lines between rows: `StyleSheet.hairlineWidth`, `border`.

**Measured widths** were taken with Arial plus 3 %, because Roboto was not at hand. Where less than 5 is left over, look at it on the phone.

---

## 3. Contrast

Computed with the WCAG formula from the values in `theme.ts`. Text needs 4.5, marks 3.

| Text | Light | Dark |
|---|---|---|
| `text` on `card` / `background` | 17.81 / 16.61 | 15.20 / 16.88 |
| `text` on `accentSoft` / `emberSoft` | 14.41 / 15.42 | 12.99 / 13.70 |
| `textDim` on `card` / `background` | 6.00 / 5.59 | 6.70 / 7.44 |
| `textDim` on `accentSoft` | 4.85 | 5.73 |
| `accent` on `card` | 4.63 | 6.87 |
| `onAccent` on `accent` | 4.63 | 7.52 |
| `accent` on `background` | **4.32, not for text** | 7.63 |
| `accent` on `accentSoft` | **3.75, not for text** | 5.87 |

| Mark | Light | Dark |
|---|---|---|
| `accent` on `card` (line, bars) | 4.63 | 6.87 |
| `accent` on `accentSoft` (bar over the band) | 3.75 | 5.87 |
| `outline` on `card` (quiet bars) | 3.55 | 3.57 |
| `textDim` on `card` (dashed line, low muscle bar) | 6.00 | 6.70 |
| `textDim` on `accentSoft` (edge of the band) | 4.85 | 5.73 |
| `ember` on `card` (ring, weeks) | 3.68 | 6.00 |
| `ember` on `emberSoft` (trophy in the box) | 3.19 | 5.41 |
| `ember` on `successSoft` (trophy in a ticked row) | 3.23 | 5.05 |
| `outline` on `accentSoft` | **2.87, don't use** | 3.05 |

Below 3 on purpose, because the same fact always stands beside it in words or numbers:

| Pair | Light | Dark | Said by |
|---|---|---|---|
| `border` on `card` (empty ring part, grid) | 1.31 | 1.29 | number in the ring and "1 more to reach your goal"; axis texts |
| `accentSoft` on `card` (band) | 1.24 | 1.17 | its edge in `textDim`, and "4 of 10" |
| `accent` against `outline` (chosen bar) | 1.31 | 1.92 | header names the bar |
| `ember` against `outline` (week reached or not) | 1.04 | 1.68 | number above each bar and the goal line |
| `accent` against `textDim` (muscle bar) | 1.29 | 1.03 | "4 of 10", "12", "22 high" |

---

## 4. Exercise screen (steps 27 to 30)

```
+--------------------------------------+
| <-  Exercise                    Edit |   header
| Overhead triceps extension           |   title, wraps
| Triceps                              |   small, dim
|                                      |
| +----------+ +----------+ +--------+ |
| | 3 months | |  1 year  | |  All   | |   ChoiceRow, 48 high
| +----------+ +----------+ +--------+ |
| [ LineCard  Estimated 1RM (i)      ] |
| [ No new best in 6 weeks           ] |   only if stalled
| [ LineCard  Heaviest set           ] |
| [ BarCard   Volume                 ] |
|                                      |
| Best weights                         |
| +----------------------------------+ |
| | 1 rep       70 kg    31 Dec 2026 | |
| |----------------------------------| |
| | 8 reps    62.5 kg    31 Dec 2026 | |
| +----------------------------------+ |
| Records                              |
| +----------------------------------+ |
| | (cup) 62.5 kg × 8                | |
| |   Heaviest weight, best          | |
| |   estimated 1RM                  | |
| |   31 Dec 2026                  > | |
| +----------------------------------+ |
| History                  23 workouts |
| +----------------------------------+ |
| | Thu, 31 Dec 2026               > | |
| | 60 × 8, 62.5 × 6, 62.5 × 6       | |
| |----------------------------------| |
| | Mon, 28 Dec 2026               > | |
| | 60 × 8, 60 × 8, 60 × 7           | |
| +----------------------------------+ |
+--------------------------------------+

Never done                               One workout
| Overhead triceps extension           |  | no period choice                     |
| Triceps                              |  | LineCard, LineCard, BarCard: 1 point |
|          Not done yet                |  | Best weights: rows up to its reps    |
|   Your sets appear here after the    |  | no "Records" (the first is a start)  |
|   first workout with it.             |  | History                    1 workout |
```

**Order.** Name, period, charts, best weights, records, history. This is the PRD's order ("charts between 'Last time' and 'History'"). When W4 comes, "Note" and "Last time" go between the muscles and the period; nothing else moves.

**Edit** moves from the solid button at the bottom to the header: text 16/600 `accent`, target 48 x 48, as "Edit" of an old workout. The header is `card`, so the contrast is 4.63.

**Muscles** become one line: "Chest · also triceps, shoulders", small, `textDim`, 4 below the name.

**Period.** Use `ChoiceRow` and not `Chip` (36 high). Width of each `(328 - 2 x 4) / 3 = 106`; "3 months" at 1.3 is 83. Spoken "Last 3 months", "Last year", "All time". Hidden with fewer than 2 workouts. If the period has none: the cards say "Not enough data yet".

**Info sheet.** An `Alert` with title "Estimated 1RM" and the text of step 27. No new component.

**Stalled card.** `Card`, no icon, no colour. Line 1 16/600 `text` "No new best in 6 weeks"; line 2 small `textDim`. The step's idea "longer rest" can't stay, as the word is not allowed: "Ideas: other reps or a lighter week."

**Section.** Heading 18/600, 8 below it a `Card` with its rows. Right of a heading: small `textDim`, same baseline, wraps below at large text.

**Best weights.** Not pressable. Row `minHeight` 36, padding vertical 8, hairline between. Columns: reps 16 `text`; weight 16/600 tabular, right; date small `textDim`, right.

| | 1.0 | 1.3 |
|---|---|---|
| "12 reps" + "1,240.5 kg" + "31 Dec 2026" | 55 + 79 + 76 = 210 | 71 + 102 + 99 = 272 |
| 2 gaps of 8, of 294 | 226, fits | 288, fits by 6 |

With W2 the date is 14 and takes 106 at 1.3: 295. Then the date goes below the weight when `large`.
Spoken as one element: "8 reps, 62.5 kilograms, 31 December 2026".

**Records.** Row `minHeight` 64, opens its workout. Trophy 20 in `ember`, 12 gap, then three lines: "62.5 kg × 8" 16/600; the kinds, small `text`, joined with a comma; date small `textDim`. Hidden without records.
Spoken: "New record, 31 December 2026, 62.5 kilograms, 8 reps, heaviest weight and best estimated 1RM", button.

**History.** Row `minHeight` 64, padding vertical 8. Line 1 date 16; line 2 sets, small `textDim`, wraps. One `Card` for all rows. Opens the workout.

**Other kinds.** `bodyweight_reps` and `duration`: their charts as in step 27, no best weights and records.

---

## 5. Trophy in a set row (step 29)

```
 Set   Last time       kg      Reps
| 1    60 × 7      [ 62.5 ]  [  8  ]  [x] |   ticked, successSoft
|(cup)                                    |
| 2    60 × 7      [ 62.5 ]  [  7  ]  [x] |
```

- Trophy 14, icon `trophy`, `ember`, **below the set number, in the same cell** (34 x 48). Gap 2.
- Why there: the row has no room beside the fields. Row 302 inside (`294 + 2 x 8 - 2 x 4`). With RPE: `34 + 56 + 62 + 48 + 28 + 48 = 276`, 5 gaps of 4 = 20, sum 296, **6 left**. An icon of 14 with its gap needs 18 and would squeeze the numbers.
- Height: number 19 + 2 + 14 = 35; at the cell's largest scale 1.2: 23 + 2 + 14 = 39. Both fit in 48, so the row keeps its height and nothing moves.
- The step says `accent`; the PRD says trophies are `ember`, so `ember`. On `successSoft` 3.23 / 5.05.
- No pop-up, no text in the row. The shape is the sign, not the colour.
- Spoken: set button "Set 1, new record"; tick "Set done, new record". When it appears, "New record" is read out once.
- W3 wants the effort ("@8") below the set number. When W3 is built, the trophy takes the free RPE column.

---

## 6. Target strip (step 30, R28)

```
| Overhead triceps extension       ... |
| +----------------------------------+ |
| | Try 62.5 kg × 8          [ Use ] | |
| | All sets had 12 reps last time   | |
| +----------------------------------+ |
|  Set  Last time     kg     Reps      |

long text
| | Try 1,240.5 kg × 12 in   [ Use ] | |
| | every set                        | |
| | One set was lighter last time    | |
```

- Below the name and the note, above the column names. Nothing to suggest: no strip and no gap.
- Box `accentSoft`, radius 12, padding 8 vertical and 12 horizontal, no edge, 8 above and below.
- Line 1 16/600 `text`. Line 2 small `textDim` (4.85 / 5.73). Both wrap.
- "Use": `Button kind="plain"`, 48 high, at least 64 wide. Its text is `accent` on `card`. It is not solid: the tick is the main action here.
- Width of the text: `294 - 24 - 64 - 8 = 198`. "Try 62.5 kg × 8" 113; "One rep more than your weakest set" 217, so 2 lines. At 1.3: button 73, text 189; line 1 147, line 2 up to 2 lines.
- Height 64 with one line each, about 82 with a wrapped second line, about 120 at 1.3.
- The fields filled by "Use" need no mark now; `accentSoft` marks come with R12.
- Spoken: the two lines as one element, "Try 62.5 kilograms, 8 reps. All sets had 12 reps last time." The button: "Use 62.5 kilograms, 8 reps".
- When the strip leaves with the first tick, the rows below move up by its height. That is accepted: the tick already happened, and the next row comes nearer.

---

## 7. Progress tab (step 33, R29)

```
+--------------------------------------+
| Progress                             |   tab header
| +----------------------------------+ |
| | (ring)  This week                | |   section 8
| |   2     1 more to reach your goal| |
| |         5 weeks in a row         | |
| | 12 weeks                         | |
| | 3  2  3  3  1  3  3  3  3  3  3  2 |
| +----------------------------------+ |
| [ Strength            last 90 days ] |   section 9
| [ Muscles           < this week  > ] |   section 10
| [ This week against your usual week] |   section 12
| [ Rep ranges          last 4 weeks ] |   section 13
| [ Body weight            74.2 kg > ] |   section 14
+--------------------------------------+

No workout yet
| +----------------------------------+ |
| | (grey   Your progress starts     | |
| |  ring   here                     | |
| |   0  )  Finish a workout to fill | |
| |         the first part of your   | |
| |         ring.                    | |
| +----------------------------------+ |
| [ Body weight               Add  > ] |
```

- `Screen scroll`; cards 16 apart. Each section is one `Card` with its heading inside.
- Without workouts only the week card and body weight. No row of empty cards.
- 1 to 3 workouts: all cards that have something true to say; Strength has its own sentence (section 9).
- The PRD doesn't place rep ranges. Step 36 puts them above body weight, so they stand there.
- No solid button on this tab: it is for looking.

---

## 8. WeekRing and 12 weeks (step 32, R29)

```
|  .-###-.    This week                |
| #       #   1 more to reach your     |
| #   2   .   goal                     |
|  #     .    5 weeks in a row         |
|   '-##'                              |
|                                      |
| 12 weeks                             |
|  3  2  3  3  1  3  3  4  3  3  3  2  |
| -#-----#--#-----#--#--#--#--#--#-----|  goal line, dashed
|  #  #  #  #     #  #  #  #  #  #  #  |
|  #  #  #  #  #  #  #  #  #  #  #  #  |
| 12 Oct                     This week |
```

**WeekRing**, 88 (Progress) and 40 (later: first tab, summary)

| | 88 | 40 |
|---|---|---|
| Stroke | 10 | 5 |
| Number | 34/700, scale up to 1.2 | 16/700, scale up to 1.2 |
| Room inside | 68; "10" at 1.2 is 47 | 30; "10" at 1.2 is 22 |
| Length of a part, goal 3 | `245 / 3 = 81.7`, less gap | `110 / 3 = 36.7`, less gap |
| Length of a part, goal 7 | `245 / 7 = 35`, less gap 5.4 | `110 / 7 = 15.7`, less gap 3.9 |

- Starts at the top, clockwise. Done parts `ember`, the others `border`. Goal 1: closed circle.
- More than the goal: full ring, real number. 0: grey ring, "0".
- Spoken, as one image: "2 of 3 workouts this week". The lines beside it are read after it.

**Text beside the ring.** Gap 16, width `294 - 88 - 16 = 190`. "This week" 18/600; then 16 `text`; streak 16 `textDim`. "1 more to reach your goal" is 188, so it may wrap: allow it. `large`: same layout, the text wraps to 2 or 3 lines; the ring stays in the vertical middle.
Streak 0: no third line, no gap. Never "0 weeks in a row".

**12 weeks.** Own small drawing with `View`s inside the week card, **not** `BarCard` (that would be a card in a card, with a 180 high chart).
- 16 below the ring. "12 weeks" small `textDim`; 8 below it the bars.
- 12 columns: `294 / 12 = 24.5` each, bar 16, gap 8.5.
- Above each bar its number, 13 tabular, `textDim`; this week `text` and 600. "10" at 1.3 is 19, less than 24.5.
- Height of the bars 48 for the larger of the goal and the largest week. 0: a line of 2 in `outline`, number 0.
- Goal reached: `ember`. Not reached: `outline`. Top corners 3.
- Goal line: dashed 1, `textDim`, behind the bars, over the full width.
- Below: first week ("12 Oct") left and "This week" right, 12, `textDim`.
- **Not pressable.** Each bar has its number, so there is nothing to ask, and a target of 24.5 would be too small.
- Spoken as one image: "Workouts in the last 12 weeks: 3, 2, 3, 3, 1, 3, 3, 4, 3, 3, 3, this week 2. Goal 3."

One week of data: eleven times 0 with the thin line, and one bar. This is true and needs no special text.

---

## 9. Strength (step 33, R29)

```
| Strength                             |
| Estimated 1RM, last 90 days          |
| Bench press               82.5 kg  > |
| /\_/^     +4 kg                      |
|--------------------------------------|
| Overhead triceps                     |
| extension                 24.5 kg  > |
| _/--      no change                  |
|--------------------------------------|
| Squat                      110 kg  > |
| ^\__      2.5 kg less                |

1 to 3 workouts
| Strength                             |
| Two more workouts with the same      |
| exercise and you see a line here.    |
```

- Two lines per row, not the one line of the PRD sketch: name, line and "82.5 kg" need `201 + 64 + 70 + 18 + 3 x 8 = 377` of 294 for "Overhead triceps extension".
- Row `minHeight` 64, padding vertical 8, opens the exercise. Hairline between rows.
- Line 1: name 16, takes the free width, wraps; value 20/600 tabular; chevron 18. Name width `294 - 18 - 2 x 8 - 70 = 190`, with "1,240.5 kg" 162. At 1.3: 169 and 132, so long names take 2 lines.
- Line 2: small line 64 x 24, 8 gap, change in small. Better: `text`. Same or less: `textDim`. The sign or word carries it, not the colour.
- Small line: 2 thick, `accent`, last point a dot of 6, 3 inset on all sides, from `react-native-svg`. Flat values: in the middle. No axis, as the number stands beside it. It starts below the smallest value, like `LineCard`.
- "Estimated" stands in the heading and not in each row.
- An exercise with one point in 90 days: no small line, no change, only the value.
- Spoken: "Bench press, estimated 1RM 82.5 kilograms, 4 kilograms more in 90 days", button. The small line is hidden.

---

## 10. MuscleCard (step 31, R29)

```
| Muscles          <  This week so far >|
|                       |min   |max    |
| Hamstrings  ####......:::::::::      | 4 of 10
| Chest       ##########::####:::      | 12
| Shoulders   ##################:###   | 22 high
|             Show all 11              |

text scale above 1.15
| Muscles                              |
| <        This week so far          > |
| Hamstrings                   4 of 10 |
| ########............:::::::::::::    |

no sets in this week
| Muscles          <  This week so far >|
| No sets in this week                 |
```

**Head.** "Muscles" 18/600, then arrow, week, arrow. Arrows: `chevron-back` and `chevron-forward`, 22, `accent`, 48 x 48. `73 + 2 x 48 + 97 = 266` of 294. At 1.3 `95 + 96 + 127 = 318`, so the week goes to its own line. Older weeks: "21 to 27 Dec" (76). In the current week the right arrow is disabled at opacity 0.4 and keeps its place.

**Row.** `minHeight` 48, opens the muscle. Columns: name 88, gap 8, bar, gap 8, number 76.
Bar width `294 - 88 - 8 - 8 - 76 = 114`. "Hamstrings" is 83, "12.5 of 15" 73.
Above 1.15: name and number on line 1, bar over the full 294 below, row about 56.

**Bar.** 12 high, radius 3.
- Scale: 0 to the larger of `setsMax x 1.25` and the largest value shown. With 10 to 20: 25 sets on 114 = 4.56 per set. 4 sets 18, 10 sets 46, 20 sets 91. At full width 11.8 per set.
- Band from min to max: `accentSoft`, 20 high, behind the bar, with an edge of 1.5 in `textDim` on the left (min) and right (max). `outline` is too weak on `accentSoft` (2.87).
- Below min: bar `textDim`. From min on: `accent`.
- 0 sets: no bar, only the band. Smallest bar 3, so that half a set can be seen.

**Number.** 16 tabular, right. Below min "4 of 10" in `textDim`; inside "12" in `text`; above max "22 high" in `text`. Never red: a week with little can be planned.

**Show all 11 / Show fewer.** Text button in the card, 48 high, full width, 16/600 `accent`. First the 5 furthest below the target.

**Spoken.** Row: "Hamstrings, 4 of 10 sets, below your range", "Chest, 12 sets, in your range", "Shoulders, 22 sets, above your range", button. Arrows: "Week before", "Week after". A change of the week is read out (`accessibilityLiveRegion="polite"` on the week).

---

## 11. Muscle screen (step 31)

```
| <-  Chest                            |
| [ BarCard  Sets per week    12 sets ]|
| [                         This week ]|
| This week so far                     |
| +----------------------------------+ |
| | Bench press               6 sets>| |
| |----------------------------------| |
| | Dip                     4.5 sets>| |
| |   counts half                    | |
| +----------------------------------+ |

nothing this week
| This week so far                     |
| No sets for this muscle yet          |
```

- `BarCard` with 8 bars, this week `highlight`, `line` = lower end of the range. Axis texts of up to 7 characters ("20 sets"): column `7 x 7.2 + 8 = 59`, plot 235, column per week 29.4, bar 20.5.
- `line` has no label on the chart. Below the card, 8 away: "Dashed line: your lower goal of 10 sets", small `textDim` on the background (5.59 / 7.44).
- Rows `minHeight` 56: name 16, wraps; "6 sets" 16/600 tabular right; second line small `textDim` if the muscle is only a secondary one. Opens the exercise.
- No data in 8 weeks: `BarCard` with eight bars of 0 is a blank chart, so pass no bars: "Not enough data yet".

---

## 12. This week against your usual week (step 33, R29)

```
| This week against your usual         |
| week                                 |
| Volume            | Training time    |
| 14,200 kg         | 2 h 40 min       |
| +12 %             | -5 %             |

large text                              no earlier weeks
| Volume                               | | Volume          | Training time    |
| 14,200 kg                            | | 4,820 kg        | 47 min           |
| +12 %                                | | no change shown, no empty line    |
|--------------------------------------|
| Training time                        |
```

- Heading 18/600 is 308 wide, so it takes 2 lines at 360 dp. Allowed.
- Two halves, line of 1 in `border` between them, 12 on each side: `(294 - 1 - 24) / 2 = 134.5`.
- Each: small `textDim` label; 20/600 tabular value; percent small. Gap 4. Not beside each other as in the PRD: `93 + 6 + 38 = 137` for volume and `101 + 6 + 28 = 135` for time don't fit in 134.5.
- "12 h 40 min" is 112, fits. At 1.3 it is 146, so above 1.15 the halves stand below each other.
- Percent: more `text`, 0 or less `textDim`. Always with its sign. No arrow and no red.
- Not pressable. Spoken per half: "Volume this week 14,200 kilograms, 12 percent more than your usual week".

---

## 13. Rep ranges (step 36)

```
| Rep ranges              last 4 weeks |
| [######|%%%%%%%%%%%%%%%%%%%%%|.....] |
| [#] 1-5 reps                    18 % |
| [%] 6-12 reps                   66 % |
| [.] 13+ reps                    16 % |

only one range
| [%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%] |
| [#] 1-5 reps                     0 % |
| [%] 6-12 reps                  100 % |
| [.] 13+ reps                     0 % |
```

- Without sets the card is hidden.
- Bar 24 high, radius 6, gap 2 between parts: `294 - 2 x 2 = 290` for 100 %, so 18 % = 52, 1 % = 2.9. Smallest part 4.
- Rows 24 high, gap 8: key 12 x 12 radius 3, name 16, percent 16/600 tabular right. Not pressable.
- Three strengths of `accent`: 100 %, 60 %, 30 %.
- [change] On a card the weaker ones are too faint in light mode (60 %: 2.39, 30 %: 1.51; needs 3). So **every part and every key gets an edge of 1.5 in full `accent`** (4.63 / 6.87). Put the opacity on an inner `View`, not on the one with the edge.
- The order in the bar is the order of the rows, and each row has its number. So it also works without colour.
- Spoken as one image: "Rep ranges, last 4 weeks: 1 to 5 reps 18 percent, 6 to 12 reps 66 percent, 13 or more reps 16 percent".

---

## 14. Body weight (step 34)

```
On the Progress tab
| Body weight               74.2 kg  > |   nothing yet:  Body weight   Add  >

| <-  Body weight                      |
| Today, in kg                         |
| [ 74.2                    ] [ Save ] |
| [ LineCard  7-day average   74.4 kg ]|
| All entries                          |
| +----------------------------------+ |
| | Sat, 2 Jan 2027    74.2 kg  (bin)| |
| |----------------------------------| |
| | Thu, 31 Dec 2026   74.6 kg  (bin)| |
| +----------------------------------+ |

nothing yet: field and Save, then       one entry: LineCard with one dot, one row
"Not enough data yet" in the LineCard; no list
```

- **Row on the tab:** `Card` with `onPress`, `minHeight` 56: 16 left, 20/600 tabular right, chevron. `90 + 98 + 18 + 16 = 222` of 294; at 1.3 `117 + 128 + 34 = 279`.
- **Field row:** `Field numeric`, gap 8, "Save" solid, 48 high, at the bottom edge of the input. It is the only solid button. `large`: button below, full width. An error stands below the field and moves the button, so align the row to the top with a button margin equal to the label height plus 4.
- **Entry row:** `minHeight` 56: date 16, weight 16/600 tabular, bin 48 x 48 (`trash-outline`, 22, `textDim`). `127 + 65 + 48 + 16 = 256` of 294. At 1.3 `166 + 85 + 48 + 16 = 315`, so above 1.15 the weight stands below the date.
- The bin is not red: red is for the question after it.
- Less or more weight is never judged: no sign, no colour.
- Spoken: field "Body weight today in kilograms"; bin "Delete 74.2 kilograms, Saturday 2 January 2027".

---

## 15. Summary and old workout (steps 29 and 35, R22)

```
| Push                                 |
| +----------------------------------+ |
| | (cup) New record: Bench press    | |
| |       62.5 kg × 8                | |
| +----------------------------------+ |
| Duration      Sets       Volume      |   as today
| ...                                  |
| Exercises                            |
| +----------------------------------+ |
| | Bench press                      | |
| | 62.5 kg × 8                      | |
| | 2.5 kg more than last time       | |
| +----------------------------------+ |
| | Squat                            | |
| | 100 kg × 5                       | |
| | 2 reps fewer than last time      | |   dim
| +----------------------------------+ |
| | Dip                              | |
| | +5 kg × 8                        | |
| | First time                       | |   dim
```

**Record box** (the PRD's `GoodLine`). Below the name, above the totals. `emberSoft`, radius 12, padding 12, no edge. Trophy 20 in `ember`, gap 12, top aligned. Text 16/600 `text`, width `328 - 24 - 20 - 12 = 272`. "New record: Bench press 62.5 kg × 8" is 287, so 2 lines; at 1.3 also 2. The PRD's limit of 2 lines holds up to 1.3; above it, no limit. Two records: "2 new records: Bench press and Dip".
No record: no box and no gap. The other good sentences come with W6.
Spoken as one element, as written; the trophy is hidden.

**Exercise card.** Name 16/600, wraps; best set 16 tabular; comparison small. Gap 4. More: `text`. Same, less, first time: `textDim`. Never red, no arrow. Words say the direction.
The PRD puts name and set on one line; "Overhead triceps extension · 62.5 kg × 8" is over 294, so they always stand on two lines.
Volume and 1RM differences of step 35 are not shown here (PRD: they stand on the exercise page).

**Old workout.** In `FinishedExercise`, the comparison is one line below the name, small, same colours, above the sets. Only when reading, not while editing. No record box there.

---

## 16. DaysCard (step 32)

**Don't show it.** PRD A4 and R29 drop it because it repeats the calendar. `components/DaysCard.tsx` exists already; leave it out of the tab and remove it, unless the owner wants it back.

If it comes back: 26 columns in 294: `(294 - 25 x 2) / 26 = 9.38`, so squares of 9.4 with gaps of 2, 7 rows: `7 x 9.4 + 6 x 2 = 78` high. It can only be a picture: no square is large enough for a finger. `accent` at 60 % has 2.39 on a light card, so one workout would need full `accent` and two a dot in `onAccent`.

---

## 17. Where the PRD or a step doesn't work

| Place | Problem at 360 dp | Here |
|---|---|---|
| R29 Strength, one line | needs 377 of 294 with a long name | two lines per row |
| R29 "14,200 kg +12 %" beside the time | 137 and 135 of 134.5 | percent below the number |
| R29 heading "This week against your usual week" | 308 of 294 | 2 lines |
| R29 "1 more to reach your goal" | 188 of 190 | may wrap |
| R29 muscle row | fits at scale 1 only | name above the bar when text is large |
| R22 name and best set on one line | too wide for long names | two lines |
| Section 4, sizes 12 and 13 go | with 14 the chart shows 3 labels and not 4, and loses up to 11 of plot | axis texts stay 12 |
| Section 4, `border` for empty ring parts | 1.31 on the card | kept; number and sentence say it |
| Section 4, `outline` | 2.87 on `accentSoft` in light mode | `textDim` for the edge of the band |
| `accent` text on the page | 4.32 in light mode | only on cards |
| Step 29 trophy in `accent` | PRD says `ember` | `ember` |
| Step 30 "longer rest" | word not allowed | left out |
| Step 31 to 33 order, `DaysCard` | PRD R29 | PRD order, no `DaysCard` |
| Step 32 `BarCard` for the weeks | card in a card, and 12 targets of 18 | small drawing with numbers |
| Step 36 three strengths | 2.39 and less in light mode | edge in full `accent` |
| `formatWeight` | gives "1240.5 kg", without the comma | widths here have room for "1,240.5 kg"; the PM decides |
