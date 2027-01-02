# Fresh look, and ideas from Kakei

Written 2027-01-02, before the code. Request: "analyze the code [of ManageExpenses] and see if we learn from it to modernize the
UI / UX for SteelDeck and implement some of its features". Kakei is a native Android app in Java, so only ideas are taken, no code.

## What Kakei does well, and what becomes of it
| Kakei | SteelDeck |
|---|---|
| The strongest thing on a screen is one number | Card "This week" on the first tab: ring, volume in large digits, usual week |
| Digits that change roll, up for more and down for less | The volume of the week rolls after a workout |
| Short rows, and only one filled button | First tab as in R18 of the UX requirements: "Next up", short rows |
| Buttons and cards give way under the finger; nothing moves if the phone has animations off | `Tap`, used by Button, Card, Chip and the rows |
| Swipe to delete, "Undo" for 8 seconds, a trash for 30 days | The same for workouts in the history |
| Search in everything, a total for each section | Search in the history, totals for each month |
| A calendar that is darker the more was spent | The calendar is darker the more sets were done |

Not taken, because it does not fit: app lock, tags, currencies, splitting, recurring entries, widget, adjustable Insights.
Later, if wanted: reading a chart with a moving finger, saved searches, a card that grows into its screen.

## First tab, from the top
1. Open workout with "Continue", if there is one.
2. **This week**, from the first finished workout on: ring (workouts of the goal), volume, "Usual week 12,400 kg" = average of the
   4 weeks before. No comparison in percent: in the middle of a week it would always look bad.
3. **Next up**, if there is a routine and no open workout: the one not done for the longest time; never done comes first, in the
   order they were made. Name, "Last done 5 days ago" or "Not done yet", exercises, and the only filled button, "Start".
   A tap on the card above the button opens the routine.
4. "Start empty workout": filled if there is no routine, else plain.
5. Backup reminder, as before.
6. **Routines**: the others as rows. A tap opens the form, "Start" starts. From 7 on: 5 rows, then "All 9 routines".
7. **Last workouts**: three rows. A tap opens the workout, "Repeat" starts it again.

Different from the drawing of R18: the week is at the top and with its volume, not one line near the end, and the empty workout is
above the routines, in reach of the thumb. The ready-made routines of R19 are not part of this.

## History
- **Search** field above the list: every word must be in the name or note of the workout, or in the name or note of one of its
  exercises. Capital letters don't matter. Nothing found: "No workout found", with "Clear search".
- **Month heading**: "January 2027", and below "3 workouts · 54 sets". During a search the totals count what was found.
- **Calendar**: three steps of blue by the number of sets, compared with the day with the most sets of that month: up to a third,
  up to two thirds, more. A key below says "Fewer sets ... More sets".

## Delete, Undo, Recently deleted
- **Swipe a card to the left**, by at least 40 % of its width: the workout is deleted without a question. Screen readers have the
  action "Delete workout" on the card. In the menu of a workout the question stays.
- **Undo bar** at the bottom for 8 seconds, after both ways. Several deletions quickly after each other: "2 workouts deleted", and
  Undo brings all back. A cross closes it.
- **Recently deleted**, a row in Settings: finished workouts of the last 30 days, newest first, each with "Restore". Nothing is
  really erased after that, as before; they only leave this list.
- Restoring brings back the sets that were deleted together with the workout, not those deleted earlier.
- Discarded workouts are not in the list: they never were in the history.

## Movement
Press: 100 ms to 97 % (cards 98 %; 95 % as in Kakei is too much for a button as wide as the screen), back in 250 ms with a soft spring. Digits: 500 ms. Rows of the history close the gap in 250 ms.
With "Remove animations" in the phone nothing moves; a pressed button gets lighter in place of smaller.
