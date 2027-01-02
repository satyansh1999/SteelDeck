# Changelog

The newest version is at the top.

## 2.1.0 (version code 3) - 2027-01-02

The database and the backups have not changed.

- **Fixed (iPhone):** the top bar no longer covers the top of Settings, New routine and the other pages behind a tab.
- **Fixed (iPhone):** the back button shows only the arrow, not "(tabs)".
- For development: Android and iOS are built side by side from one checkout (`tools/build-ios.sh` is new).

## 2.0.0 (version code 2) - 2027-01-02

The database and the backups have not changed. Backups of version 0.1 can still be restored.

- **New: Progress.** Seven sections: workouts, volume, strength, records, sets per muscle, one muscle over time, and what changed. Chips at the top choose the time, from 4 weeks to all, and filter by muscle, routine and exercise. Tap a bar to choose it, or move your finger across a chart to read it. "See workouts" opens what is behind a number.
- **Changed:** Settings is no longer a tab. The gear at the top of every tab opens it, and each row shows its present value.
- **New:** "This week" and "Next up", the routine that you have not done for the longest time, on the first tab.
- **New:** every tab says what to do when it is empty.
- **Changed:** the backup reminder on the first tab is one quiet line.

History:

- **New:** a search field, the same filters as in Progress, a line that adds up what was found, and totals for each month.
- **New:** swipe a workout to the left to delete it. "Undo" brings it back for 8 seconds, "Recently deleted" in the settings for 30 days.
- **Changed:** the calendar is darker the more sets were done on a day.

Appearance:

- **New:** "Mode" chooses light or dark, or follows the phone.
- **New:** eight color themes. Navy is the theme until you choose another one; if you have chosen one before, it stays.
- **Changed:** cards have no border, and "New exercise" is a floating button.

## 0.1.0

The first version: exercises, routines, logging a workout, history with a calendar, charts and records of an exercise, a target for today, five color themes, and backups to a file.
