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
  if grep -A4 'FATAL EXCEPTION' shots/$n.log | grep -q "Process: $p"; then grep -A25 'FATAL EXCEPTION' shots/$n.log; echo "$n fell over"; exit 1; fi
  adb shell dumpsys activity activities | grep -iE 'ResumedActivity' | head -2
  adb shell am force-stop $p; adb shell input keyevent KEYCODE_HOME
done
# The movements, with the sample mails, in the Pivot Shipping app.
npm install --silent --no-save --prefix android/node playwright-core >/dev/null
adb shell "am start -W -a android.intent.action.VIEW -d 'https://mail.pivotscl.com/#demo' -n com.pivotscl.mail/com.google.androidbrowserhelper.trusted.LauncherActivity"
sleep 15
adb forward tcp:9222 localabstract:chrome_devtools_remote
moved=0; NODE_PATH=android/node/node_modules node android/moves.cjs || moved=1
# The pictures, small, also in the log: they can be looked at from anywhere.
pip install -q pillow
python3 - <<'P'
import base64, glob, io
from PIL import Image
for f in sorted(glob.glob('shots/*.png')):
    i = Image.open(f).convert('RGB'); i.thumbnail((360, 800)); b = io.BytesIO(); i.save(b, 'JPEG', quality=60)
    print('PIC', f, base64.b64encode(b.getvalue()).decode())
P

exit $moved
