#!/usr/bin/env bash
# Adds the NeonLan native plugin (offline WiFi/Hotspot multiplayer) to the generated Android project.
set -euo pipefail
cd "$(dirname "$0")/.."
PKG=android/app/src/main/java/com/rajiv/neonarcade
mkdir -p "$PKG"
cp native/NeonLanPlugin.java native/NeonUpdatePlugin.java native/MainActivity.java "$PKG/"
M=android/app/src/main/AndroidManifest.xml
sed -i 's#<uses-permission android:name="android.permission.INTERNET" />#&\n    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />\n    <uses-permission android:name="android.permission.ACCESS_WIFI_STATE" />\n    <uses-permission android:name="android.permission.CHANGE_WIFI_MULTICAST_STATE" />\n    <uses-permission android:name="android.permission.WAKE_LOCK" />\n    <uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />#' "$M"
sed -i 's#</application>#    <receiver android:name=".NeonUpdatePlugin$Result" android:exported="false" />\n    </application>#' "$M"
grep -q REQUEST_INSTALL_PACKAGES "$M" && grep -q 'NeonUpdatePlugin$Result' "$M"
grep -q CHANGE_WIFI_MULTICAST_STATE "$M"
# version from CI run number so each APK installs over the previous one
if [ -n "${VERSION_CODE:-}" ]; then
  sed -i "s/versionCode 1/versionCode ${VERSION_CODE}/; s/versionName \"1.0\"/versionName \"1.${VERSION_CODE}\"/" android/app/build.gradle
fi
echo "android patched"
