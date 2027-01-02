# The same as env.ps1, for Git Bash:  source tools/env.sh
export ANDROID_HOME="$(cygpath -m "$LOCALAPPDATA")/Android/Sdk"
export JAVA_HOME="${JAVA_HOME:-C:/Program Files/Java/jdk-23}"
export PATH="$(cygpath -u "$USERPROFILE")/tools/node-v22.24.0-win-x64:$(cygpath -u "$JAVA_HOME")/bin:$(cygpath -u "$ANDROID_HOME")/platform-tools:$(cygpath -u "$ANDROID_HOME")/emulator:$PATH"
