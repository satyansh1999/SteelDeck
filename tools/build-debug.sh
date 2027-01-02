#!/bin/bash
# Builds the debug app for the emulator and installs it. Then start Metro in mobile/: npx expo start
# On Windows use this instead of "npx expo run:android", which fails on too long paths.
# The processor type is that of this computer's emulator. For another: STEELDECK_ARCHS=arm64-v8a tools/build-debug.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
INIT=()
case "$(uname -s)" in
  MINGW*|MSYS*) source "$ROOT/tools/env.sh"; INIT=(-I "$(cygpath -m "$ROOT/tools/windows-short-paths.init.gradle")") ;;
  *) export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}" ;;
esac
# An emulator on an Apple Silicon Mac is ARM, one on an Intel or Windows PC is x86_64.
case "$(uname -m)" in arm64|aarch64) ARCH=arm64-v8a ;; *) ARCH=x86_64 ;; esac
cd "$ROOT/mobile"
[ -d android ] || npx expo prebuild --platform android
cd android
NODE_ENV=development ./gradlew app:assembleDebug ${INIT[@]+"${INIT[@]}"} --max-workers=6 --console=plain -PreactNativeArchitectures="${STEELDECK_ARCHS:-$ARCH}"
"$ANDROID_HOME/platform-tools/adb" install -r app/build/outputs/apk/debug/app-debug.apk
"$ANDROID_HOME/platform-tools/adb" reverse tcp:8081 tcp:8081
