#!/usr/bin/env bash
# Compile with the installed Android SDK, no Gradle downloads required.
set -euo pipefail
cd "$(dirname "$0")/.."
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:?Set ANDROID_HOME to the Android SDK path}}"
tools="$(find "$sdk/build-tools" -mindepth 1 -maxdepth 1 -type d | grep -E '/[0-9]+\.[0-9]+\.[0-9]+$' | sort -V | tail -1)"
jar="$sdk/platforms/android-35/android.jar"
test -s "$jar"
mkdir -p build
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
mkdir -p "$work"/{classes,assets,dex,res/drawable}
python3 tools/standalone.py "$work/assets/index.html"
cp dist/icon-192.png "$work/res/drawable/icon.png"
"$tools/aapt2" compile --dir "$work/res" -o "$work/res.zip"
"$tools/aapt2" link -o "$work/unsigned.apk" --manifest android/AndroidManifest.xml \
  -I "$jar" -A "$work/assets" "$work/res.zip"
javac -source 8 -target 8 -classpath "$jar" -d "$work/classes" android/src/MainActivity.java
"$tools/d8" --lib "$jar" --min-api 26 --output "$work/dex" "$work/classes"/com/afreenpoly/mindglitch/*.class
(cd "$work/dex" && zip -q -0 "$work/unsigned.apk" classes.dex)
"$tools/zipalign" -f 4 "$work/unsigned.apk" "$work/aligned.apk"
# This key is temporary on CI. Set MG_KEYSTORE for repeatable local preview installs.
ks="${MG_KEYSTORE:-$work/preview.jks}"
if [[ ! -f "$ks" ]]; then
  keytool -genkeypair -keystore "$ks" -storepass android -keypass android \
    -keyalg RSA -keysize 2048 -validity 5000 -alias preview -dname 'CN=MindGlitch Preview'
fi
"$tools/apksigner" sign --ks "$ks" --ks-pass pass:android --out build/MindGlitch.apk "$work/aligned.apk"
"$tools/apksigner" verify --verbose build/MindGlitch.apk
"$tools/aapt2" dump badging build/MindGlitch.apk | grep -E 'package:|launchable-activity:|targetSdkVersion'
sha256sum build/MindGlitch.apk
