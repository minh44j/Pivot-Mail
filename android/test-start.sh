#!/usr/bin/env bash
# Installs both apps, starts each, photographs the start and what stands there later, and fails if one falls over.
set -e
mkdir -p shots
adb shell 'echo "chrome --disable-fre --no-default-browser-check --no-first-run" > /data/local/tmp/chrome-command-line'
for a in shipping:com.pivotscl.mail travel:com.pivottmc.mail; do
  n=${a%%:*}; p=${a##*:}
  adb install -r android/app/build/outputs/apk/$n/debug/app-$n-debug.apk
  adb logcat -c
  adb shell am start -W -n $p/com.google.androidbrowserhelper.trusted.LauncherActivity
  sleep 2; adb exec-out screencap -p > shots/$n-1-start.png
  sleep 25; adb exec-out screencap -p > shots/$n-2-later.png
  adb logcat -d > shots/$n.log
  if grep -A4 'FATAL EXCEPTION' shots/$n.log | grep -q "Process: $p"; then echo "$n fell over"; exit 1; fi
  adb shell dumpsys activity activities | grep -iE 'ResumedActivity' | head -2
  adb shell am force-stop $p; adb shell input keyevent KEYCODE_HOME
done
