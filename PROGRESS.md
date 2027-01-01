# Progress

The plan is in the `Ironbook-plan` repository next to this one. This file records where
SteelDeck stands and where it differs from the plan.

- [x] 01 Accounts and tools (Windows, Android first; Mac items deferred)
- [ ] 02 Create the Expo project
- [ ] 03 First builds
- [ ] 04 Copy the tested core
- [ ] 05 Connect the app to the database

## Decisions (2027-01-01)
| Decision | Effect |
|---|---|
| The app is called SteelDeck, not Ironbook | App id `dev.satyansh.steeldeck` |
| Windows PC, Android first | iPhone build and 7-day renewal wait for a Mac. The code stays iOS-ready. |
| Node 22.24.0, portable, in `%USERPROFILE%\tools` | The system Node is unchanged. Load it with `. .\tools\env.ps1`. |
| Java 23 that is already installed, if the build accepts it | No extra JDK |
| One local commit per step | Nothing is pushed |
