# Sets up this terminal for building SteelDeck. Run with a leading dot:  . .\tools\env.ps1
$node = "$env:USERPROFILE\tools\node-v22.24.0-win-x64"
if (Test-Path $node) { $env:Path = "$node;$env:Path" }
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
if (-not $env:JAVA_HOME) { $env:JAVA_HOME = "C:\Program Files\Java\jdk-23" }
$env:Path = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:ANDROID_HOME\emulator;$env:Path"
