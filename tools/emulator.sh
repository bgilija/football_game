#!/usr/bin/env bash
# Starts the app in the emulator of the workflow, touches it, and takes a picture after every step.
set -euo pipefail
out=artifacts/emulator
mkdir -p "$out"
app=com.pixelcareer.game
adb install -r apk/*.apk
adb shell settings put system accelerometer_rotation 0
# Android explains the full screen once. The explanation would cover the buttons.
adb shell settings put secure immersive_mode_confirmations confirmed
adb logcat -c
adb shell am start -W -n "$app/.MainActivity" | tee "$out/start.txt"
size=$(adb shell wm size | grep -o '[0-9]*x[0-9]*' | tail -1)
width=${size%x*}
height=${size#*x}
picture() { adb exec-out screencap -p > "$out/$1.png"; }
# In thousandths of the screen.
tap() { adb shell input tap $((width * $1 / 1000)) $((height * $2 / 1000)); }
sleep 15
picture 1-title
adb shell uiautomator dump /sdcard/ui.xml > /dev/null || true
adb pull /sdcard/ui.xml "$out/title.xml" || true
button() {
  # The middle of the first button with this text.
  adb shell uiautomator dump /sdcard/ui.xml > /dev/null
  adb shell cat /sdcard/ui.xml | tr '>' '\n' | grep -m1 "text=\"$1\"" |
    sed -E 's/.*bounds="\[([0-9]+),([0-9]+)\]\[([0-9]+),([0-9]+)\]".*/\1 \2 \3 \4/' |
    awk '{ print int(($1 + $3) / 2), int(($2 + $4) / 2) }'
}
spot=$(button "Quick match")
adb shell input tap $spot
sleep 3
picture 2-setup
spot=$(button "Kick off")
adb shell input tap $spot
sleep 8
picture 3-live
adb shell input keyevent KEYCODE_BACK
sleep 2
picture 4-back
adb logcat -d > "$out/log.txt"
# The process must still be there, and nothing may have crashed.
adb shell pidof "$app"
if grep -E "FATAL EXCEPTION|Uncaught (Type|Reference|Syntax)Error" "$out/log.txt"; then exit 1; fi
