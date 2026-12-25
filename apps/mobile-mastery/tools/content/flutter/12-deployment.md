---
id: f-m12
module: f-m12
title: Deployment
blurb: Ship to users: Android APK and AAB, iOS IPA, signing and provisioning, Google Play and App Store Connect, Firebase App Distribution, CI/CD with Fastlane, environments, release management and versioning.
mins: 50
objectives: Build signed Android App Bundles and iOS archives and explain what each signing artefact is for | Configure development, staging and production environments with flavors and compile-time defines | Automate build and upload with CI/CD and Fastlane | Plan versioning, staged rollouts and rollback for a release
prereqs: f-m11
links: Build and release an Android app | https://docs.flutter.dev/deployment/android ;; Build and release an iOS app | https://docs.flutter.dev/deployment/ios ;; Continuous delivery with Fastlane | https://docs.flutter.dev/deployment/cd ;; Flavors | https://docs.flutter.dev/deployment/flavors
---
## Release overview

Shipping a mobile app differs from deploying a service: you cannot roll back a binary on users' devices, store review adds delay, and old versions stay in use for months. So releases are **built reproducibly in CI, signed with protected keys, rolled out gradually, and monitored**, with a server-side kill switch for emergencies (see feature flags later).

> [!NOTE] Coming from Spring: the AAB or IPA is your jar or container image. The store is the registry plus the deployment target, and signing is how the platform trusts your artefact.

Always build with `--release`, test the exact release artefact on a real device (obfuscation, minification and permissions behave differently from debug), and keep the build commands in scripts, not in someone's memory.

## Android APK and AAB

Android has two artefact types:

- **APK:** an installable package. Use it for direct installs, internal testing and sideloading. `flutter build apk --release`; add `--split-per-abi` to produce smaller per-architecture APKs.
- **AAB (Android App Bundle):** the publishing format. Google Play generates optimised APKs for each device from it, so users download less. Required for new apps on Google Play. `flutter build appbundle --release`.

```bash
flutter build appbundle --release \
  --obfuscate --split-debug-info=build/symbols \
  --dart-define-from-file=config/prod.json
# output: build/app/outputs/bundle/release/app-release.aab
```

`--obfuscate` with `--split-debug-info` makes reverse engineering harder and shrinks the binary; **keep the symbols directory**, since you need it to de-obfuscate crash stack traces (upload it to your crash reporter). Set `applicationId`, `minSdk` and `targetSdk` in `android/app/build.gradle(.kts)`. Play enforces a minimum target API level that rises each year, so check the current requirement before each release. Test the AAB with `bundletool` or via an internal test track.

## iOS IPA

iOS apps are built and signed on macOS with Xcode. Flutter produces an archive and an `.ipa`:

```bash
flutter build ipa --release \
  --obfuscate --split-debug-info=build/symbols \
  --export-options-plist=ios/ExportOptions.plist \
  --dart-define-from-file=config/prod.json
# output: build/ios/ipa/*.ipa  and  build/ios/archive/Runner.xcarchive
```

Prerequisites: an Apple Developer Program membership, a bundle identifier that matches the one registered with Apple, capabilities enabled (push, associated domains), a distribution certificate and a provisioning profile, and the correct deployment target. Run `pod install` (or use Swift Package Manager if your Flutter version has enabled it) before building. Upload the IPA with Xcode's Organizer, Transporter, `xcrun altool` replacement tools, or Fastlane. A Mac is required, so CI needs a macOS runner.

## App signing

Signing proves the app comes from you and has not been altered.

**Android:** the **upload key** signs the artefact you upload; with **Play App Signing** Google holds the **app signing key** and re-signs the APKs delivered to users. This allows resetting a lost upload key.

```properties
# android/key.properties  (never commit this file or the keystore)
storePassword=<from the secret manager>
keyPassword=<from the secret manager>
keyAlias=upload
storeFile=../../keys/upload-keystore.jks
```

```kotlin
// android/app/build.gradle.kts (outline): read key.properties and set signingConfigs.release
```

Create the keystore with `keytool`, back it up in a secure vault, and inject it into CI from encrypted secrets. **iOS:** signing uses a certificate (private key on a Mac or CI keychain) plus a provisioning profile, covered next. Losing or leaking signing material is a serious incident, so limit who can access it and rotate if exposed.

## Provisioning profiles

On iOS, a **provisioning profile** ties together the app id, the certificate that signs it and, for non-store builds, the devices allowed to run it.

- **Development:** runs on registered test devices.
- **Ad hoc:** distribution to a limited list of registered devices.
- **App Store:** distribution through TestFlight and the App Store; no device list.
- **Enterprise:** in-house distribution for organisations with that programme.

Profiles expire, and they must include the certificate and capabilities you use; a mismatch produces "no matching provisioning profile found". Two ways to manage them: Xcode **automatic signing** (easy for a single developer) or **manual signing** with profiles from the developer portal, and for teams **Fastlane match**, which stores certificates and profiles encrypted in a private repository and syncs them to every machine and CI run.

## App Store Connect

App Store Connect is Apple's portal for apps. The path to release:

1. Create the app record with the bundle id, name, category and privacy details.
2. Upload a build (it is processed, which can take minutes).
3. Distribute through **TestFlight** to internal testers (immediately) and external testers (after a beta review).
4. Fill in metadata: screenshots, description, keywords, support URL, privacy policy, age rating, and the App Privacy "nutrition label" that declares data collection.
5. Submit for review, choosing manual or automatic release, or a phased release over seven days.

Common rejection reasons: crashes, missing demo account for the reviewer, incomplete privacy information, unexplained permission requests, broken links and placeholder content. Review times vary, so do not schedule a launch on the hour. The App Store Connect API (used by Fastlane) allows automating uploads and metadata.

## Google Play Console

Play Console is Google's equivalent. Release tracks form a pipeline: **internal testing** (up to a small list, available within minutes), **closed testing**, **open testing**, then **production**.

Steps: create the app, complete the store listing, content rating, data safety form and target audience, upload the AAB to a track, add release notes, and roll out. Use a **staged rollout** (for example 5 percent, then 20, 50, 100) and monitor crashes and ANRs in **Android vitals** before widening. Personal developer accounts created after a recent policy change must meet closed-testing requirements before production access, and policies change often, so read the current requirements in the console rather than relying on old guides. You can halt a rollout, but you cannot take a binary back from users who already installed it.

## Firebase App Distribution

Firebase App Distribution sends pre-release builds (APK, AAB or IPA) to testers by email or groups, before store review.

```bash
# After building, using the Firebase CLI
firebase appdistribution:distribute build/app/outputs/flutter-apk/app-release.apk \
  --app <FIREBASE_ANDROID_APP_ID> \
  --groups "qa-team,product" \
  --release-notes "Build $BUILD_NUMBER: checkout fixes"
```

It gives a quick feedback loop for QA and stakeholders and works from CI. iOS builds need testers' devices to be registered in an ad hoc profile. Use it for per-commit or nightly builds, and use TestFlight and Play internal testing when you want the same distribution path as production.

## Environment configuration

Apps usually run against several environments (dev, staging, production) that differ in API base URL, keys, analytics projects and app identity. Two Flutter mechanisms:

- **Compile-time defines:** `--dart-define=API_URL=https://staging.example.com` or `--dart-define-from-file=config/staging.json`, read with `String.fromEnvironment('API_URL')`.
- **Flavors:** native build variants (Android product flavors, iOS schemes and configurations) that change the application id, name, icon and Firebase config files, so dev and prod can be installed side by side.

```dart
class Env {
  static const apiUrl = String.fromEnvironment('API_URL', defaultValue: 'https://api.example.com');
  static const sentryDsn = String.fromEnvironment('SENTRY_DSN');
}
// flutter run --flavor staging -t lib/main_staging.dart --dart-define-from-file=config/staging.json
```

**Anything in the app can be extracted.** Defines and assets are not secrets: do not embed private keys, database passwords or API secrets in the binary. Public identifiers (a Firebase web API key, a Maps key restricted by package name) are acceptable when restricted on the provider side. Keep real secrets on the server.

## CI/CD

CI builds and tests on every change; CD delivers builds to testers and stores. A typical release pipeline:

1. Trigger on a version tag or a release branch.
2. Check out, install the pinned Flutter version, restore caches.
3. Run format, analyse and tests.
4. Build the signed AAB (Linux runner) and IPA (macOS runner) using secrets for keys.
5. Upload symbols to the crash reporter.
6. Upload to Play internal testing and TestFlight (or Firebase App Distribution).
7. Notify the team, attach the artefact and the changelog.

```yaml
# .github/workflows/release-android.yml (outline)
on: { push: { tags: ['v*'] } }
jobs:
  android:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: subosito/flutter-action@v2
        with: { channel: stable, cache: true }
      - run: flutter pub get && flutter test
      - run: echo "$KEYSTORE_BASE64" | base64 -d > keys/upload-keystore.jks
        env: { KEYSTORE_BASE64: "${{ secrets.KEYSTORE_BASE64 }}" }
      - run: flutter build appbundle --release --build-number=${{ github.run_number }}
```

Store keystores and passwords in the CI secret store, never in the repository, and restrict the release workflow to protected tags or branches. Workflows, runners and actions change, so verify versions against your CI provider's documentation.

## Fastlane

Fastlane is a Ruby-based automation tool for builds, signing, screenshots and store uploads. Lanes are scripts in a `Fastfile`.

```ruby
# android/fastlane/Fastfile
default_platform(:android)

platform :android do
  desc "Upload the AAB to the Play internal track"
  lane :internal do
    upload_to_play_store(
      track: "internal",
      aab: "../build/app/outputs/bundle/release/app-release.aab",
      json_key: ENV["PLAY_JSON_KEY_PATH"],
      skip_upload_metadata: true
    )
  end
end

# ios/fastlane/Fastfile
platform :ios do
  lane :beta do
    match(type: "appstore", readonly: true)
    upload_to_testflight(ipa: "../build/ios/ipa/app.ipa", skip_waiting_for_build_processing: true)
  end
end
```

Use an App Store Connect API key (not a personal Apple ID password) and a Play service account JSON for CI authentication. Fastlane's `match` handles iOS certificates, `deliver` uploads metadata and screenshots, and `supply` is the Android uploader. Pin the Fastlane version in a `Gemfile`.

## Versioning

Flutter reads the version from `pubspec.yaml`: `version: 2.4.1+37`.

- **Build name** `2.4.1` is the user-visible **semantic version** (`major.minor.patch`).
- **Build number** `37` must **increase with every upload** to the stores (Android `versionCode`, iOS `CFBundleVersion`).

Override both at build time: `flutter build appbundle --build-name=2.4.1 --build-number=37`. Let CI own the build number (a run counter or a timestamp-derived integer) so humans cannot reuse one. Android's `versionCode` has a hard maximum of 2.1 billion, so avoid schemes that overflow. Use semantic versioning meaningfully: patch for fixes, minor for compatible features, major for breaking changes in behaviour or data. Tag the commit, generate the changelog from it, and keep a **minimum supported version** check from the server to force upgrades when an API change breaks old clients.

## Release management

A release is a process, not a command.

- **Release train:** branch on a fixed cadence (for example every two weeks), stabilise, ship, so releases are predictable.
- **Checklist:** all tests green, release notes, migration tested from the previous version, store listing and privacy forms current, symbols uploaded, feature flags set.
- **Staged rollout:** 1 to 5 percent, watch crash-free rate and key business metrics, then expand. Halt on regression.
- **Hotfix path:** a branch from the release tag, a minimal fix, expedited review, and a merge back.
- **Rollback reality:** you cannot withdraw an installed binary. Mitigate with feature flags, remote config, server-side compatibility for old clients, and a forced-update gate for dangerous versions.
- **Post-release:** monitor, triage crash reports, and write a short retrospective for incidents.

Keep a list of supported OS and app versions and an end-of-life policy, because the server must keep serving old clients until they have updated.

## Summary

Build signed, reproducible artefacts in CI: AABs for Google Play and IPAs for the App Store, using protected signing keys and, on iOS, provisioning profiles managed by Xcode or Fastlane match. Separate environments with flavors and compile-time defines, but never ship real secrets in the binary. Distribute to testers through Firebase App Distribution, TestFlight and Play tracks, version with a semantic build name and an ever-increasing build number, and release in stages with monitoring, flags and a forced-update path instead of relying on rollback.

## Knowledge check

### Which artefact do you upload to Google Play for a new app?
- A debug APK
- An unsigned APK
- [x] A signed Android App Bundle (AAB)
- A zip of the `build` folder
Why: Play requires the AAB format for new apps and generates optimised APKs per device. APKs remain useful for direct installs and testing.

### What must be true of the build number each time you upload to a store?
- It must equal the build name
- It can be reused if the code did not change
- [x] It must be higher than any previously uploaded build number
- It must be a prime number
Why: Stores use `versionCode` and `CFBundleVersion` to order releases and reject duplicates. CI should generate it automatically.

### Why should you keep the `--split-debug-info` symbols directory?
- It is needed to install the app
- It speeds up startup
- [x] It lets you de-obfuscate stack traces from crash reports
- It contains the signing keys
Why: Obfuscated release builds produce unreadable stack traces. The symbol files map them back to Dart function names.

### What is the role of a provisioning profile on iOS?
- It stores app screenshots
- It replaces the bundle identifier
- [x] It links the app id, signing certificate, capabilities and, where applicable, allowed devices
- It encrypts network traffic
Why: The profile tells iOS the build is authorised for this app, signed by this certificate, with these entitlements, on these devices or for store distribution.

### Why is putting a payment provider's secret key in `--dart-define` unsafe?
- Defines are not supported in release mode
- Defines increase the app size
- [x] Anything compiled into the app can be extracted, so secrets must stay on the server
- Defines are visible only on iOS
Why: A determined user can recover strings from the binary. Compile-time defines hide values from source control, not from users.

## Exercises

### Build commands for staging and production {easy}
Write the commands that build a staging APK and a production AAB, each with its own defines file and a build number taken from the environment variable `BUILD_NUMBER`, and obfuscation enabled for production.
Expected: Two commands with the correct flags.
Hint: `--dart-define-from-file`, `--build-number`, `--obfuscate`.
Solution:
```bash
# Staging APK
flutter build apk --release \
  --dart-define-from-file=config/staging.json \
  --build-number="$BUILD_NUMBER"

# Production AAB
flutter build appbundle --release \
  --obfuscate --split-debug-info=build/symbols \
  --dart-define-from-file=config/prod.json \
  --build-number="$BUILD_NUMBER"
```
Explain: Each environment reads its own configuration file, the CI-provided build number guarantees increasing values, and production adds obfuscation with a symbols directory that must be archived. Reference commands, not executed here.

### A CI-owned build number {medium}
Write a small Dart or shell function that derives an increasing integer build number from the CI run number and a base offset of 1000, and explain why using the date alone as `yyMMdd` fails when you release twice in a day.
Input: run number 37, offset 1000
Expected: 1037
Hint: The number only has to increase and fit in a 32-bit integer for Android.
Solution:
```bash
BUILD_NUMBER=$(( 1000 + GITHUB_RUN_NUMBER ))   # 1000 + 37 = 1037
echo "$BUILD_NUMBER"
```
Explain: A monotonic counter always increases, even for several builds a day. A `yyMMdd` date repeats within a day, so the second upload would be rejected for reusing the number. The offset lets you continue above a previously used manual number. Reference code, not executed here.

### Plan a safe rollout {hard}
Your new version changes the local database schema and an API field. Write a rollout plan with stages, metrics and an abort condition, and name two mitigations for the fact that you cannot recall the binary.
Expected: A plan with stages, thresholds and a rollback strategy.
Hint: Think of server compatibility and remote switches.
Solution:
```text
1. Server first: deploy the API so it accepts both old and new field shapes.
2. Internal testing and TestFlight: migrate a real old database file; confirm no data loss.
3. Staged rollout: 1% -> 5% -> 20% -> 50% -> 100%, each held at least 24 hours.
4. Metrics per stage: crash-free sessions >= 99.5%, ANR rate not above baseline, migration error events = 0, sign-in success and checkout conversion within 2% of baseline.
5. Abort: halt the rollout if any metric breaches; ship a hotfix build with a higher build number.
Mitigations: (a) a remote feature flag that disables the new code path for affected users; (b) a minimum-version gate or "update required" screen controlled from the server for versions found harmful.
```
Explain: Because installed binaries cannot be revoked, safety comes from backwards-compatible servers, small exposure at first, quantitative abort criteria, and server-controlled switches. The thresholds are examples to adapt to your product. Reference plan, not executed here.

## Interview

### What is the difference between an APK and an AAB, and which do you publish? {beginner}
Short: An APK is an installable package; an AAB is the publishing format from which Google Play generates device-specific APKs.
Detail: AABs let Play deliver only the code, resources and ABI a device needs, which cuts download size. New apps on Google Play must use AABs. APKs are still used for direct installs, internal builds and distribution outside Play, for example through Firebase App Distribution. Both need to be signed.
Mistake: Uploading an APK signed with a debug key, or losing the keystore.
Follow-up: What is Play App Signing? | How do you test an AAB locally?

### How do you manage multiple environments safely in Flutter? {intermediate}
Short: Use flavors for app identity and `--dart-define-from-file` for configuration, and keep real secrets on the server.
Detail: Flavors give dev, staging and production different bundle ids, names, icons and Firebase projects so they install side by side. Compile-time defines supply the API base URL and public keys, read through a single `Env` class. CI passes the correct file per build. Everything in the binary can be extracted, so private credentials belong behind your backend, and provider keys must be restricted by package name or bundle id.
Mistake: Committing production keys, or switching environments at runtime in a release build.
Follow-up: How do you handle per-environment Firebase config files? | How would you run a staging build against production data safely?

### Describe a production release process that limits the damage of a bad build. {advanced}
Short: Automated signed builds, internal and beta testing, staged rollout with metrics, feature flags, and a forced-update path.
Detail: CI builds from a tag and uploads symbols and artefacts. QA validates on TestFlight and Play internal tracks, including an upgrade from the previous version with real data. Production rolls out in stages, with automatic or manual gates on crash-free rate, ANRs and business KPIs. Risky functionality sits behind remote flags, and the API keeps compatibility with old clients for a defined support window. If something slips through, halt the rollout, disable via flag, and ship a hotfix with a higher build number. A short post-incident review improves the checklist.
Mistake: Releasing to 100 percent at once on a Friday with no flag or monitoring.
Follow-up: How do you decide the support window for old versions? | What do you monitor in the first hour?
