#!/usr/bin/env bash
# Builds a separate Android APK or iOS IPA for every app (or the ids given).
# Usage: scripts/build-mobile.sh android|ios [app-id ...]      Output: out/
# Android signing: set KS_PATH, KS_PASS, KEY_ALIAS, KEY_PASS to release-sign (otherwise a -test debug APK is made).
set -euo pipefail
PLATFORM=$1; shift || true
VERSION=${VERSION:-1.0.0}; CODE=${VERSION_CODE:-1}
# apps can limit their platforms in native/apps.json ("platforms": ["android"]); default = all
IDS=${*:-$(node -p "require('./native/apps.json').filter(a=>!a.platforms||a.platforms.includes('$PLATFORM')).map(a=>a.id).join(' ')")}
mkdir -p out
for ID in $IDS; do
  NAME=$(node -p "require('./native/apps.json').find(a=>a.id==='$ID').name")
  FILE=$(node -p "require('./native/apps.json').find(a=>a.id==='$ID').file")
  APPID=$(node -p "require('./native/apps.json').find(a=>a.id==='$ID').appId")
  # "nativeHttp": true → Capacitor native HTTP, so the app can call APIs without browser CORS (Market Pulse live quotes)
  HTTP=$(node -p "require('./native/apps.json').find(a=>a.id==='$ID').nativeHttp ? 'true' : 'false'")
  # "camera": true → CAMERA permission so the WebView can scan barcodes (Kirana Khata)
  CAMERA=$(node -p "require('./native/apps.json').find(a=>a.id==='$ID').camera ? 'true' : 'false'")
  # "storage": true → backups in public Documents: Android 10 and older need storage permission + legacy storage
  STORAGE=$(node -p "require('./native/apps.json').find(a=>a.id==='$ID').storage ? 'true' : 'false'")
  echo "::group::$NAME ($PLATFORM)"
  node scripts/prepare-web.mjs "$ID"
  cat > capacitor.config.json <<JSON
{ "appId": "$APPID", "appName": "$NAME", "webDir": "www", "backgroundColor": "#0a0c11", "appendUserAgent": "nkApp",
  "server": { "androidScheme": "https" }, "android": { "allowMixedContent": false }, "ios": { "contentInset": "never" },
  "plugins": { "CapacitorHttp": { "enabled": $HTTP } } }
JSON
  rm -rf android ios assets && mkdir -p assets && cp native/icons/$ID/{icon-only,icon-foreground,icon-background,splash,splash-dark}.png assets/
  npx cap add "$PLATFORM"
  if [ "$PLATFORM" = android ]; then
    npx capacitor-assets generate --android --iconBackgroundColor '#0a0c11' --iconBackgroundColorDark '#0a0c11' --splashBackgroundColor '#0a0c11' --splashBackgroundColorDark '#0a0c11'
    npx cap sync android
    if [ "$CAMERA" = true ]; then sed -i 's#</manifest>#    <uses-permission android:name="android.permission.CAMERA" />\n</manifest>#' android/app/src/main/AndroidManifest.xml; fi
    if [ "$STORAGE" = true ]; then
      sed -i 's#</manifest>#    <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="29" />\n    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />\n</manifest>#' android/app/src/main/AndroidManifest.xml
      sed -i 's#<application#<application android:requestLegacyExternalStorage="true"#' android/app/src/main/AndroidManifest.xml
    fi
    if [ -d "native/android/$ID" ]; then node scripts/android-native.mjs "$ID" "$APPID"; fi
    sed -i "s/versionCode 1$/versionCode $CODE/; s/versionName \"1.0\"/versionName \"$VERSION\"/" android/app/build.gradle
    (cd android && chmod +x gradlew && if [ -n "${KS_PATH:-}" ]; then ./gradlew assembleRelease --no-daemon -q; else ./gradlew assembleDebug --no-daemon -q; fi)
    if [ -n "${KS_PATH:-}" ]; then
      BT=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
      "$BT/zipalign" -p -f 4 android/app/build/outputs/apk/release/app-release-unsigned.apk aligned.apk
      "$BT/apksigner" sign --ks "$KS_PATH" --ks-pass env:KS_PASS --ks-key-alias "$KEY_ALIAS" --key-pass env:KEY_PASS --out "out/$FILE-Android-$VERSION.apk" aligned.apk
      rm aligned.apk
    else
      cp android/app/build/outputs/apk/debug/app-debug.apk "out/$FILE-Android-$VERSION-test.apk"
    fi
  else
    npx capacitor-assets generate --ios --iconBackgroundColor '#0a0c11' --splashBackgroundColor '#0a0c11' --splashBackgroundColorDark '#0a0c11'
    npx cap sync ios
    sed -i '' "s/CURRENT_PROJECT_VERSION = 1;/CURRENT_PROJECT_VERSION = $CODE;/g; s/MARKETING_VERSION = 1.0;/MARKETING_VERSION = $VERSION;/g" ios/App/App.xcodeproj/project.pbxproj
    if [ -d ios/App/App.xcworkspace ]; then SRC="-workspace ios/App/App.xcworkspace"; else SRC="-project ios/App/App.xcodeproj"; fi
    rm -rf build Payload
    xcodebuild $SRC -scheme App -configuration Release -sdk iphoneos -destination 'generic/platform=iOS' \
      -derivedDataPath build CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY="" -quiet build
    mkdir Payload && cp -R build/Build/Products/Release-iphoneos/App.app Payload/
    zip -qr "out/$FILE-iOS-$VERSION-unsigned.ipa" Payload && rm -rf Payload
  fi
  echo "::endgroup::"
done
ls -la out
