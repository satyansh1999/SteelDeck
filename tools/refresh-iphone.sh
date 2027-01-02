#!/bin/bash
# Rebuilds the app with a fresh 7-day signature and installs it over the old one
# on the iPhone (cable or same Wi-Fi). The data in the app stays.
#   refresh-iphone.sh          only when the last renewal is 3 or more days old
#   refresh-iphone.sh --force  now
# Settings: tools/iphone.env (copy iphone.env.example).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
source "$ROOT/tools/iphone.env"   # IPHONE_UDID TEAM_ID BUNDLE_ID SCHEME NODE_DIR
export PATH="$NODE_DIR:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin" LANG=en_US.UTF-8

STATE="$HOME/Library/Application Support/steeldeck-iphone-refresh"
PROFILES="$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"
BUILD_INFO="$ROOT/mobile/src/buildInfo.ts"
mkdir -p "$STATE"
log() { echo "$(date '+%F %T') $*"; }
notify() { osascript -e "display notification \"$1\" with title \"SteelDeck on iPhone\"" || true; }

last=$(cat "$STATE/last-success" 2>/dev/null || echo 0)
age_days=$(( ($(date +%s) - last) / 86400 ))
if [ "${1:-}" != "--force" ] && [ "$age_days" -lt 3 ]; then
  log "renewed $age_days day(s) ago, nothing to do"; exit 0
fi

mkdir "$STATE/lock" 2>/dev/null || { log "another run is active (or remove $STATE/lock)"; exit 0; }
cp "$BUILD_INFO" "$STATE/buildInfo.backup"
cleanup() { cp "$STATE/buildInfo.backup" "$BUILD_INFO"; rmdir "$STATE/lock"; }
trap cleanup EXIT

if ! xcrun devicectl device info details --device "$IPHONE_UDID" --timeout 30 >/dev/null 2>&1; then
  log "iPhone not reachable; the next run tries again"
  if [ "$age_days" -ge 5 ]; then notify "Signature ends soon. Unlock the iPhone on the same Wi-Fi or connect the cable."; fi
  exit 0
fi

# Xcode reuses a cached profile until it ends, and with it the old end date.
# Remove only this app's profile, so that Xcode asks Apple for a new one.
if [ -d "$PROFILES" ]; then
  for p in "$PROFILES"/*.mobileprovision; do
    [ -e "$p" ] || continue
    id=$(security cms -D -i "$p" 2>/dev/null | plutil -extract Entitlements.application-identifier raw - 2>/dev/null || true)
    if [ "$id" = "$TEAM_ID.$BUNDLE_ID" ]; then rm "$p"; log "removed the old profile"; fi
  done
fi

# Only ios/ is made or touched here; android/ stays as it is.
if [ ! -d "$ROOT/mobile/ios/$SCHEME.xcworkspace" ]; then
  log "making the iOS project"
  (cd "$ROOT/mobile" && { [ -d ios ] || npx expo prebuild --platform ios --no-install; } && cd ios && pod install)
fi

echo "export const BUILD_TIME = $(date +%s)000;" > "$BUILD_INFO"
log "building"
if ! xcodebuild -workspace "$ROOT/mobile/ios/$SCHEME.xcworkspace" -scheme "$SCHEME" -configuration Release \
    -destination "id=$IPHONE_UDID" -derivedDataPath "$ROOT/mobile/ios/build" \
    -allowProvisioningUpdates DEVELOPMENT_TEAM="$TEAM_ID" CODE_SIGN_STYLE=Automatic build > "$STATE/build.log" 2>&1; then
  log "build failed, see $STATE/build.log"; tail -20 "$STATE/build.log"
  notify "Renewal failed. See build.log."; exit 1
fi
APP="$ROOT/mobile/ios/build/Build/Products/Release-iphoneos/$SCHEME.app"
ends=$(security cms -D -i "$APP/embedded.mobileprovision" 2>/dev/null | plutil -extract ExpirationDate raw - 2>/dev/null || true)
ends_s=$(/bin/date -j -u -f '%Y-%m-%dT%H:%M:%SZ' "$ends" +%s 2>/dev/null || echo 0)
if [ "$ends_s" -lt $(( $(date +%s) + 5 * 86400 )) ]; then
  log "the new build is only valid until '${ends:-unknown}': the profile was not renewed"
  notify "Renewal failed: old signature."; exit 1
fi
log "installing"
if ! xcrun devicectl device install app --device "$IPHONE_UDID" "$APP" > "$STATE/install.log" 2>&1; then
  log "install failed, see $STATE/install.log"; notify "Install failed. Unlock the iPhone."; exit 1
fi
date +%s > "$STATE/last-success"
log "done, valid until $ends"
