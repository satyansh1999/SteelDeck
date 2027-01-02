# Changelog

The newest version is at the top.

## 2.2.0 (version code 4) - not released yet

The database has not changed. Backups of older versions can still be restored, and 2.1 can read the backups of 2.2.

Workouts:

- **New:** swipe a set to the left to remove it. "Undo" brings it back for 8 seconds, also with what was only typed.
- **New:** 125 more exercises, 181 in all: hip adduction, reverse, rope and barbell wrist curls, and more for every muscle. "Wrist curl" is now called "Dumbbell wrist curl"; its history stays.
- **New:** the search for exercises also finds equipment and muscles, with the words in any order: "cable curl".
- **Changed:** "Discard workout" is no longer a red button below the sets. It is in the menu "⋯" at the top, says how many ticked sets would be lost, and has "Undo" for 8 seconds.
- **New:** "Finish workout" below the last exercise, where the red button was. "Finish" at the top stays.
- **Changed:** new sets fade in, and the others glide to their place.
- **Fixed:** after the first tick the sets jumped up, so that a quick second tap could hit the wrong one. The room of the target stays now.
- **Fixed:** "Finish" at the top was cut off with very large text.
- **Fixed:** a second quick tap on "Undo" could hit what was behind it.

Progress:

- **New:** six more sections: rep ranges, most trained exercises, training days, sets over time, workout length, and push, pull and legs. The last three are hidden at first.
- **New:** "Customise Progress", the button at the top of the tab: choose which sections are shown, and drag them into your order.
- **Changed:** the bars glide to their new values when you change the filter.
- **Fixed (iPhone):** numbers beside a chart could be cut off.

Backup:

- **New:** automatic backup into a folder of your choice: every day, week or month. Older files of the app in it are deleted, as many as you choose stay. It is off until you turn it on. The files are not encrypted.
- **New:** a backup also has your settings. Restoring fills in what you have not chosen on this phone yet. It never turns the automatic backup on.
- **New:** exercises, routines and workouts that are there twice are merged, after a restore and when the app starts. Exercises with the same name but another way of tracking both stay. If one of yours has the name of a new starter exercise, the spelling of the starter exercise stays.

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
