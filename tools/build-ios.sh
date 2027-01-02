#!/bin/bash
# Builds the debug app for the iOS simulator and installs it. Mac only. Then start Metro in mobile/: npx expo start
# One Metro serves the iOS and the Android app at the same time.
# Only mobile/ios is made or touched, so Android can be built at the same time.
# The first booted simulator is used, else: STEELDECK_SIM=<name or UDID> tools/build-ios.sh
# After a new native library or a change in app.json: delete mobile/ios and run this again.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# CocoaPods stops without a UTF-8 locale.
export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8
SIM="${STEELDECK_SIM:-$(xcrun simctl list devices booted | grep -E 'iPhone|iPad' | grep -oE '[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}' | head -1 || true)}"
[ -n "$SIM" ] || { echo "Start a simulator first, or set STEELDECK_SIM"; exit 1; }
xcrun simctl bootstatus "$SIM" -b >/dev/null
cd "$ROOT/mobile"
[ -d ios ] || npx expo prebuild --platform ios --no-install
cd ios
pod install
KIND=id
case "$SIM" in *-*-*-*-*) ;; *) KIND=name ;; esac
xcodebuild -workspace SteelDeck.xcworkspace -scheme SteelDeck -configuration Debug -sdk iphonesimulator \
  -destination "$KIND=$SIM" -derivedDataPath build/simulator -quiet build
xcrun simctl install "$SIM" build/simulator/Build/Products/Debug-iphonesimulator/SteelDeck.app
xcrun simctl launch "$SIM" dev.satyansh.steeldeck
