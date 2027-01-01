#!/bin/bash
# Runs refresh-iphone.sh every 6 hours while you are logged in to the Mac.
# Remove it again:  launchctl bootout gui/$(id -u)/steeldeck.iphone-refresh && rm ~/Library/LaunchAgents/steeldeck.iphone-refresh.plist
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
[ -f "$ROOT/tools/iphone.env" ] || { echo "First create tools/iphone.env"; exit 1; }
PLIST="$HOME/Library/LaunchAgents/steeldeck.iphone-refresh.plist"
LOG="$HOME/Library/Logs/steeldeck-iphone-refresh.log"
mkdir -p "$(dirname "$PLIST")"
rm -f "$PLIST"
plutil -create xml1 "$PLIST"
plutil -insert Label -string steeldeck.iphone-refresh "$PLIST"
plutil -insert ProgramArguments -json '["/bin/bash"]' "$PLIST"
plutil -insert ProgramArguments.1 -string "$ROOT/tools/refresh-iphone.sh" "$PLIST"
plutil -insert StartInterval -integer 21600 "$PLIST"
plutil -insert RunAtLoad -bool true "$PLIST"
plutil -insert StandardOutPath -string "$LOG" "$PLIST"
plutil -insert StandardErrorPath -string "$LOG" "$PLIST"
[ "${1:-}" = "--print" ] && { cat "$PLIST"; exit 0; }
launchctl bootout "gui/$(id -u)/steeldeck.iphone-refresh" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$PLIST"
echo "Installed. Log: $LOG"
