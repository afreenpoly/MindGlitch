#!/usr/bin/env bash
# This script creates a temporary emulator on a fresh GitHub-hosted Linux runner.
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
image="system-images;android-35;google_apis;x86_64"
if [[ ! -w /dev/kvm ]]; then
  sudo setfacl -m "u:$(id -un):rw" /dev/kvm
fi
sdkmanager "$image" "platform-tools" "emulator" > build/sdk.log
export ANDROID_USER_HOME="$HOME/.android"
export ANDROID_AVD_HOME="$ANDROID_USER_HOME/avd"
mkdir -p "$ANDROID_AVD_HOME"
echo no | avdmanager create avd -n mindglitch_test -k "$image" -d pixel_6 -p "$ANDROID_AVD_HOME/mindglitch_test.avd"
# Some command-line tool releases write the pointer in the XDG config tree.
if [[ ! -f "$ANDROID_AVD_HOME/mindglitch_test.ini" ]]; then
  printf 'avd.ini.encoding=UTF-8\npath=%s/mindglitch_test.avd\ntarget=android-35\n' "$ANDROID_AVD_HOME" > "$ANDROID_AVD_HOME/mindglitch_test.ini"
fi
test -f "$ANDROID_AVD_HOME/mindglitch_test.avd/config.ini"
emulator -list-avds | grep -Fx mindglitch_test
adb start-server
emulator -avd mindglitch_test -no-snapshot -no-window -no-audio -no-boot-anim -gpu swiftshader -memory 3072 -cores 2 -camera-back none >build/boot.log 2>&1 &
pid=$!
trap 'adb emu kill || true' EXIT
for _ in {1..15}; do
  kill -0 "$pid" || { tail -60 build/boot.log; exit 1; }
  if adb devices | grep -q '^emulator-'; then break; fi
  sleep 2
done
timeout 230s bash -c 'adb wait-for-device; while [ "$(adb shell getprop sys.boot_completed | tr -d "\r")" != 1 ]; do sleep 2; done' || { tail -60 build/boot.log; exit 1; }
kill -0 "$pid"
adb shell input keyevent KEYCODE_WAKEUP
adb shell wm dismiss-keyguard
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put global animator_duration_scale 0
adb install build/MindGlitch.apk
adb shell am start -W -n com.afreenpoly.mindglitch/.MainActivity
python3 tools/android_check.py
