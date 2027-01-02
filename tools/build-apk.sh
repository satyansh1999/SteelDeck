#!/bin/bash
# Builds a standalone Android APK, signed with your own key. Runs on a Mac and in Git Bash on Windows.
# Once: mkdir -p ~/keys && keytool -genkeypair -v -keystore ~/keys/steeldeck.jks -alias steeldeck -keyalg RSA -keysize 2048 -validity 20000
# Keep ~/keys/steeldeck.jks and its password for ever: updates need the same key.
#
# Only for tests: STEELDECK_KEY=debug signs with the public debug key of the template.
# Never put such an APK on a phone that should keep its data.
# STEELDECK_ARCHS limits the processor types, for example x86_64 for the emulator.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
case "$(uname -s)" in
  MINGW*|MSYS*) source "$ROOT/tools/env.sh"; EXT=.bat; INIT=(-I "$(cygpath -m "$ROOT/tools/windows-short-paths.init.gradle")") ;;
  *) export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"; EXT=; INIT=() ;;
esac
KEY="$HOME/keys/steeldeck.jks"
if [ "${STEELDECK_KEY:-}" != debug ] && [ ! -f "$KEY" ]; then echo "No key at $KEY, see the top of this file"; exit 1; fi
cd "$ROOT/mobile"
# First the code alone: a missing file shows after seconds here, and after minutes in Gradle.
BUNDLE="$(mktemp -d)"
trap 'rm -rf "$BUNDLE"' EXIT
case "$(uname -s)" in MINGW*|MSYS*) BUNDLE_FILE="$(cygpath -m "$BUNDLE")/app.js" ;; *) BUNDLE_FILE="$BUNDLE/app.js" ;; esac
npx expo export:embed --platform android --dev false --entry-file node_modules/expo-router/entry.js --bundle-output "$BUNDLE_FILE"
npx expo prebuild --platform android --clean
(cd android && ./gradlew app:assembleRelease ${INIT[@]+"${INIT[@]}"} --max-workers=6 ${STEELDECK_ARCHS:+-PreactNativeArchitectures=$STEELDECK_ARCHS})
SIGNER="$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)/apksigner$EXT"
mkdir -p "$ROOT/dist"
OUT="$ROOT/dist/steeldeck-$(node -p "require('./app.json').expo.version").apk"
APK="$(ls android/app/build/outputs/apk/release/app-release*.apk | head -1)"
if [ "${STEELDECK_KEY:-}" = debug ]; then
  cp "$APK" "$OUT"   # Gradle signed it with the debug key already
else
  "$SIGNER" sign --ks "$KEY" --ks-key-alias steeldeck --out "$OUT" "$APK"   # asks for the password
fi
"$SIGNER" verify "$OUT"
echo "$OUT"
