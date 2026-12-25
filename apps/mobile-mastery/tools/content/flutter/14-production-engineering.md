---
id: f-m14
module: f-m14
title: Production Engineering
blurb: Run an app you cannot log into: crash reporting with Crashlytics, structured logging, analytics, performance monitoring, leak and network debugging, observability, flags and remote config, app security and secure API communication.
mins: 55
objectives: Wire global error handling to a crash reporter with symbolication and useful context | Design structured, privacy-safe logging, analytics and performance signals | Use feature flags and remote configuration to change behaviour without a release | Apply a mobile security baseline including certificate pinning trade-offs and secure token handling
prereqs: f-m12
links: Firebase Crashlytics for Flutter | https://firebase.google.com/docs/crashlytics/get-started?platform=flutter ;; Handling errors in Flutter | https://docs.flutter.dev/testing/errors ;; Flutter DevTools | https://docs.flutter.dev/tools/devtools ;; Android app security | https://developer.android.com/privacy-and-security/security-tips
---
## Why production is different

On a server you can read logs and attach a debugger. A mobile app runs on millions of devices you do not control, with unknown OS versions, flaky networks and users who never report bugs. You learn about problems only from signals the app sends, so **instrumentation is a feature you build before launch**. The loop is: detect (crash and error reports, metrics), triage (who, which versions, how many), reproduce (context, breadcrumbs, devices), fix, release in stages, and verify with the same metrics.

> [!NOTE] Coming from Spring: Crashlytics is your exception tracker, Analytics and Performance Monitoring are your metrics, structured logs are your log aggregation, and feature flags and remote config are your config server, delivered to a device instead of a service.

## Production debugging

You cannot attach a debugger to a user's phone, so debugging means gathering evidence:

- **Reproduce locally first:** match app version, build mode, OS version, device class, locale, network conditions and account state from the report. Run the **release or profile** build, since behaviour and timing differ from debug.
- **Breadcrumbs:** the last N user and system events (screen opened, request failed, permission denied) recorded with the crash.
- **Custom keys:** user id (hashed), environment, feature flags, last route, memory class.
- **Reproduction aids:** a hidden diagnostic screen or a "send logs" action for support (with consent), and a way to replay a request sequence with a stub backend.
- **Symbolication:** release builds with `--obfuscate` need the uploaded symbol files to turn stack traces readable.
- **Bisect by version:** if a problem started with one release, diff what changed (dependencies, flags, backend).

Remember that real devices expose OEM quirks, low memory kills, background restrictions and slow storage that emulators do not.

## Crash reporting

A crash reporter collects uncaught errors with a stack trace and device context. Dart has several error channels, and you must hook **all** of them:

```dart
Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();

  // 1. Errors thrown inside the Flutter framework (build, layout, paint, gestures)
  FlutterError.onError = (details) {
    FlutterError.presentError(details);          // keep console output in debug
    reporter.recordFlutterError(details);
  };

  // 2. Uncaught asynchronous errors that escape to the platform dispatcher
  PlatformDispatcher.instance.onError = (error, stack) {
    reporter.recordError(error, stack, fatal: true);
    return true; // handled
  };

  // 3. Errors in other isolates
  Isolate.current.addErrorListener(RawReceivePort((pair) {
    final List<dynamic> p = pair;
    reporter.recordError(p.first, StackTrace.fromString(p.last.toString()), fatal: true);
  }).sendPort);

  runApp(const App());
}
```

Also replace the red error widget in release with a friendly one through `ErrorWidget.builder`. Native crashes (a C++ or Kotlin crash in a plugin) are captured by the native crash handlers the SDK installs. Group by root cause, track the **crash-free users and sessions** rate per version, and treat a drop as a release-blocking signal. Report non-fatal errors too (failed requests, parse errors), with rate limits so one bug cannot flood the service.

## Firebase Crashlytics

Crashlytics is Firebase's crash reporter. Setup outline (check the current docs for the exact steps, since the CLI and plugin names change):

```bash
dart pub global activate flutterfire_cli
flutterfire configure              # creates firebase_options.dart per platform and flavor
flutter pub add firebase_core firebase_crashlytics
```

```dart
await Firebase.initializeApp(options: DefaultFirebaseOptions.currentPlatform);

FlutterError.onError = FirebaseCrashlytics.instance.recordFlutterFatalError;
PlatformDispatcher.instance.onError = (error, stack) {
  FirebaseCrashlytics.instance.recordError(error, stack, fatal: true);
  return true;
};

// Context that makes a crash debuggable
final c = FirebaseCrashlytics.instance;
await c.setCustomKey('env', Env.name);
await c.setUserIdentifier(hashedUserId);          // never an email or phone number
c.log('checkout: payment sheet opened');          // a breadcrumb attached to later crashes
```

Disable collection in debug (`setCrashlyticsCollectionEnabled(!kDebugMode)`) and respect user consent. For obfuscated builds, upload the Dart symbols (`firebase crashlytics:symbols:upload` or the Gradle and Xcode integration), otherwise stack traces are unreadable. Use the **Android vitals** (ANRs) and Xcode Organizer data in addition, because some failures, such as being killed for memory, are not Dart exceptions.

## Logging

Logging in an app serves two audiences: developers while debugging, and support or monitoring in production.

```dart
enum LogLevel { debug, info, warning, error }

abstract interface class Log {
  void call(LogLevel level, String message, {Map<String, Object?> data, Object? error, StackTrace? stack});
}

class AppLog implements Log {
  @override
  void call(LogLevel level, String message, {Map<String, Object?> data = const {}, Object? error, StackTrace? stack}) {
    if (kDebugMode) debugPrint('[${level.name}] $message $data');
    if (level.index >= LogLevel.warning.index) breadcrumbs.add(level, message, data);
    if (level == LogLevel.error) reporter.recordError(error ?? message, stack);
  }
}
```

Principles: use **levels**, log **structured data** (key and value, not concatenated strings), include correlation ids so you can match a request in the app to one in the backend, and keep a **bounded ring buffer** instead of writing unlimited files. Never log secrets, tokens, full request bodies, passwords or personal data, because logs get uploaded and shared. Do not use `print` in production code (the `avoid_print` lint helps); `debugPrint` throttles output; `dart:developer`'s `log` integrates with DevTools. Disable verbose logging in release builds.

## Analytics

Analytics answers product and reliability questions: how many users reach checkout, where they drop, which features are used. Firebase Analytics (Google Analytics for Firebase), Amplitude, Mixpanel and PostHog are common choices.

```dart
await FirebaseAnalytics.instance.logEvent(
  name: 'checkout_completed',
  parameters: {'items': cart.count, 'value': cart.total.minor / 100, 'currency': cart.total.currency},
);
```

Good practice: write a **tracking plan** (event names, parameters, owners) in the repository; use a consistent naming scheme; send events through one `Analytics` interface so you can change vendors and fake it in tests; avoid personal data in parameters; collect only what you will use; and respect consent rules (GDPR, DPDP and the platform privacy labels) by gating collection behind the user's choice. Validate events in the vendor's debug view before release, and add the app version and flag state as dimensions so changes are comparable.

## Performance monitoring

Lab profiling shows what is possible, but **field data** shows what users experience. Capture:

- **Startup time** (cold and warm), per device class.
- **Screen render times** and slow and frozen frames.
- **Network request** duration, size and failure rate per endpoint.
- **Custom traces** around important operations (login, search, checkout).
- **App size** and **ANR** and **crash-free** rates.

```dart
final trace = FirebasePerformance.instance.newTrace('load_catalogue');
await trace.start();
try {
  await repo.refreshCatalogue();
  trace.setMetric('items', items.length);
} finally {
  await trace.stop();
}
```

Report **percentiles** (p50, p90, p99) rather than averages, segment by OS version and device tier, and set alerts on regressions after a release. Sample wisely, since high-volume tracing has its own cost.

## Memory leaks

In production, leaks show up as the app being killed for memory (OOM), gradual slowdown, or growing memory in long sessions. To find them:

1. Reproduce with a **loop** (open and close a screen 20 times) in profile mode.
2. In DevTools **Memory**, take a heap snapshot before and after; **diff** them and look for classes whose instance count grows with each loop, such as `_ChatScreenState`.
3. Use the retaining path to see **what is holding** the object: a stream subscription, a global singleton, a `Timer`, a closure capturing `this`, or a listener never removed.
4. Fix by cancelling and disposing in `dispose`, using weak references where appropriate, and capping caches.
5. Add a regression test (for example with the `leak_tracker` support in `flutter_test`) so it stays fixed.

```dart
@override
void dispose() {
  _scroll.dispose();
  _sub.cancel();
  _timer?.cancel();
  super.dispose();
}
```

Also look at **native memory**: large decoded images and platform views are outside the Dart heap, so check the Android Studio and Xcode memory profilers, and handle `didHaveMemoryPressure` by clearing caches.

## Network debugging

Most production bugs involve the network: slow responses, wrong payloads, auth failures, certificate problems.

- **DevTools Network view** lists Dart `HttpClient` traffic with timings and bodies.
- **A debugging proxy** (Charles, mitmproxy, Proxyman) shows all traffic. Android needs a network security configuration that trusts a user CA in debug builds only, and the proxy settings must be set on the device. Apps with **certificate pinning** will refuse the proxy, so pinning should be disabled in debug flavors.
- **Dio logging** with a log interceptor (headers redacted) in debug, and `LogInterceptor` off in release.
- **Correlation ids:** send `X-Request-Id` with each request and log it, so support can find the backend trace.
- **Simulate bad networks:** Android emulator network throttling, Network Link Conditioner on iOS, or a proxy with delays and drops, to test timeouts, retries and offline behaviour.
- **Check the basics:** status codes, `Content-Type`, compression, redirects, clock skew with tokens, and DNS or proxy issues on corporate networks.

## Observability

Observability is the ability to answer new questions about the system from its signals. For an app, the three signals are **errors** (crash and non-fatal reports), **metrics** (performance, funnels, rates) and **logs and traces** (breadcrumbs, request ids). The value is in **joining** them: a crash report that carries the app version, flags, last route and a request id lets you jump from the device to the backend trace in OpenTelemetry-style tooling.

Define **service level objectives** for the client, for example "crash-free sessions of at least 99.5 percent", "p90 cold start under 2.5 seconds on mid-range devices", "checkout success of at least 98 percent". Build a dashboard and alerts per release, with the **release** as the main dimension, so you can see the effect of each rollout and halt it when an SLO breaks. Keep data minimal and compliant, with retention limits and no raw personal data.

## Feature flags

A feature flag is a runtime switch that decides whether code runs. Uses: gradual rollout, kill switches, experiments (A/B), and shipping unfinished work safely ("dark launch").

```dart
abstract interface class Flags {
  bool isEnabled(String key, {bool fallback = false});
}

class RemoteFlags implements Flags {
  RemoteFlags(this._config);
  final FirebaseRemoteConfig _config;
  @override
  bool isEnabled(String key, {bool fallback = false}) {
    try {
      return _config.getBool(key);
    } catch (_) {
      return fallback;
    }
  }
}

// if (flags.isEnabled('new_checkout')) NewCheckout() else const OldCheckout()
```

Rules: always define a **safe default** that works offline, keep flags short-lived and **remove them** after rollout (flag debt is real), name them clearly, log the flag state in crash reports, and test both branches. Do not hide security checks behind a flag that a user can toggle; evaluation of anything that matters must also happen on the server. A **kill switch** is the most valuable flag, because it is the only way to disable a bad feature on already-installed versions.

## Remote configuration

Remote config delivers values (strings, numbers, JSON) to the app without a release: API endpoints, timeouts, copy, thresholds, minimum supported version, maintenance banners.

```dart
final rc = FirebaseRemoteConfig.instance;
await rc.setConfigSettings(RemoteConfigSettings(
  fetchTimeout: const Duration(seconds: 10),
  minimumFetchInterval: kDebugMode ? Duration.zero : const Duration(hours: 1),
));
await rc.setDefaults(const {'min_version': '1.0.0', 'new_checkout': false});
await rc.fetchAndActivate();       // fetch on start, activate when ready, never block the first frame on it
```

Practical rules: ship **in-app defaults** so the app works offline and on first launch; fetch in the background and apply at a safe moment (next launch or screen) to avoid UI changing under the user; throttle fetches; validate values and fall back on bad data; target by version, platform or cohort; and keep sensitive values out, since the config is delivered to the client. Use it for a **forced update** gate: compare the installed version with `min_version` and show an update screen.

## App security

Assume the device and binary are in the attacker's hands. The practical baseline, aligned with the OWASP Mobile Application Security guidance:

- **Do not store secrets in the app** (API secrets, private keys). Anything compiled in can be extracted.
- **Protect data at rest:** tokens in Keychain or Keystore through secure storage, no sensitive data in plain files, logs, screenshots (use `FLAG_SECURE` for sensitive screens) or backups.
- **Authenticate properly:** short-lived tokens, refresh with rotation, server-side authorisation for everything, biometric prompts via `local_auth` as a convenience layer.
- **Minimise permissions** and data collection.
- **Validate all input,** including deep link parameters and data from other apps.
- **Harden the build:** obfuscation raises the effort but is not security, enable code shrinking, and keep dependencies updated with a scan for known vulnerabilities (`dart pub outdated`, an SCA tool).
- **Detect a hostile environment** (root, jailbreak, debugger, emulator, tampering) only for high-risk apps such as banking, using platform integrity APIs (Play Integrity, App Attest) verified **on the server**. Client-side checks alone can be bypassed.

Treat the client as untrusted: never rely on the UI to enforce a rule that the backend must enforce. Plan for incident response: a way to revoke tokens, force upgrade and rotate keys.

## Secure API communication

- **Use TLS everywhere.** Android blocks cleartext traffic by default on current versions and iOS App Transport Security requires HTTPS. Do not disable these globally to make a test work.
- **Validate certificates:** never ship a `badCertificateCallback` that returns true.
- **Certificate or public key pinning** narrows trust to your server's key. It defends against a compromised certificate authority or a user-installed malicious CA, but has operational risk: a certificate rotation or an unplanned change can lock every user out. If you pin, pin the **public key** (SPKI hash) with **a backup key**, include an expiry or remote kill switch, and test the rotation. Many apps decide that normal TLS plus short-lived tokens is enough.
- **Authenticate each request** with a bearer token over TLS, and bind sensitive actions with re-authentication or step-up.
- **Defend the server too:** rate limiting, input validation and idempotency keys, because a modified client can send anything.
- **Protect against replay and tampering** for high-risk operations with signed requests or nonces handled on the server.
- **Keep responses lean** so that no personal data is returned unnecessarily.

```dart
// Android: network_security_config.xml (debug only trust of user CAs is added in a debug source set)
// <network-security-config>
//   <base-config cleartextTrafficPermitted="false" />
// </network-security-config>
```

Combine these with the earlier work on token storage and refresh to complete a secure client.

## Summary

Instrument before you ship: hook every Dart error channel to a reporter, upload symbols, add breadcrumbs and keys, and track crash-free rates per release. Use structured, privacy-safe logs, a planned analytics schema and field performance percentiles; debug leaks with heap diffs and networks with proxies and correlation ids. Keep feature flags and remote config with safe defaults so you can switch features off after release, and treat the client as untrusted: no embedded secrets, secure storage, TLS with careful pinning decisions, and server-side enforcement.

## Knowledge check

### Which three places must a Flutter app hook to catch most uncaught errors?
- `main` and `build` only
- `print` and `debugPrint`
- [x] `FlutterError.onError`, `PlatformDispatcher.instance.onError` and an isolate error listener
- Only `try`/`catch` in widgets
Why: Framework errors, asynchronous errors that escape to the platform and errors from other isolates take different paths, so each needs a hook.

### Why must you upload symbol files for an obfuscated release build?
- To enable crash reporting
- To reduce the app size
- [x] To turn obfuscated stack traces back into readable Dart names
- To sign the app
Why: Obfuscation renames symbols. The mapping files let the crash service symbolicate traces.

### What is the safest default for a feature flag when remote config cannot be fetched?
- Throw an exception
- Enable every feature
- [x] A defined in-app default that keeps the app working, usually the stable behaviour
- Wait until the network returns
Why: Flags must never block the app. A safe local default allows offline start and avoids exposing unfinished features.

### What is the main operational risk of certificate pinning?
- It slows down JSON parsing
- It disables TLS
- [x] A certificate or key change can lock users out of the app
- It prevents using HTTPS
Why: If the pinned key no longer matches the server, requests fail for every installed version. Backup pins and a remote escape hatch reduce the risk.

### Which approach finds a screen-related memory leak?
- Reading the crash log only
- Reinstalling the app
- [x] Looping open and close of the screen and diffing heap snapshots in DevTools
- Adding more caches
Why: A growing instance count of the screen's classes across loops shows a leak, and the retaining path shows what holds it.

## Exercises

### Add context to a crash report {easy}
Write a function `attachContext` that sets custom keys for the app environment, the active feature flags and the last route name on your crash reporter interface.
Expected: A function that sets three keys and handles missing values.
Hint: Define the reporter as an interface so it can be faked.
Solution:
```dart
abstract interface class CrashReporter {
  Future<void> setKey(String key, Object value);
}

Future<void> attachContext(
  CrashReporter reporter, {
  required String env,
  required Map<String, bool> flags,
  String? lastRoute,
}) async {
  await reporter.setKey('env', env);
  await reporter.setKey('flags', flags.entries.where((e) => e.value).map((e) => e.key).join(','));
  await reporter.setKey('last_route', lastRoute ?? 'unknown');
}
```
Explain: Keys turn an anonymous stack trace into something you can filter and reproduce. Using an interface lets tests assert the keys without Firebase. Only non-personal data goes in. Reference code, not executed here.

### A bounded breadcrumb buffer {medium}
Implement `Breadcrumbs` that keeps the latest N entries and returns them oldest first, so they can be attached to a crash report.
Input: capacity 3; add a, b, c, d
Expected: [b, c, d]
Complexity: O(1) per add, O(N) memory
Hint: A `Queue` from `dart:collection` supports adding to the end and removing from the front.
Solution:
```dart
import 'dart:collection';

class Breadcrumbs {
  Breadcrumbs(this.capacity) : assert(capacity > 0);
  final int capacity;
  final _items = Queue<String>();

  void add(String message) {
    _items.addLast(message);
    if (_items.length > capacity) _items.removeFirst();
  }

  List<String> snapshot() => List.unmodifiable(_items);
}
```
Explain: A queue gives constant-time append and removal at both ends, and the cap keeps memory bounded however long the session is. The snapshot copy avoids exposing the internal queue. Reference code, not executed here.

### Forced update gate {hard}
Write `bool needsUpdate(String installed, String minimum)` that compares semantic versions `major.minor.patch`, treating missing parts as zero, and returns true when the installed version is lower.
Input: ("1.9.0","1.10.0"), ("2.0","2.0.0"), ("2.1.5","2.1.4")
Expected: true, false, false
Complexity: O(1) for fixed-length versions
Hint: Compare numbers, not strings: "1.9" is lower than "1.10".
Solution:
```dart
bool needsUpdate(String installed, String minimum) {
  List<int> parse(String v) {
    final parts = v.split('+').first.split('.').map((p) => int.tryParse(p) ?? 0).toList();
    while (parts.length < 3) {
      parts.add(0);
    }
    return parts;
  }

  final a = parse(installed);
  final b = parse(minimum);
  for (var i = 0; i < 3; i++) {
    if (a[i] != b[i]) return a[i] < b[i];
  }
  return false;
}
```
Explain: Strings would compare "1.9.0" greater than "1.10.0". Parsing to integers and comparing part by part gives the correct order. The build number after `+` is ignored, missing parts default to zero, and equal versions do not need an update. Reference code, not executed here.

## Interview

### How do you make sure crashes in production are visible and actionable? {beginner}
Short: Hook all error channels to a crash reporter, upload symbols, and attach context and breadcrumbs.
Detail: Use `FlutterError.onError`, `PlatformDispatcher.onError` and isolate listeners, plus the native handlers of the SDK. Upload obfuscation symbols per release, add custom keys (environment, flags, route), and record non-fatal errors. Watch the crash-free rate per version and alert on regressions. Respect user consent and keep personal data out of reports.
Mistake: Catching exceptions and swallowing them silently, so they never reach the reporter.
Follow-up: What is the difference between fatal and non-fatal reports? | How do you handle ANRs?

### How would you design feature flags and remote config responsibly? {intermediate}
Short: Ship safe defaults, fetch in the background, apply at safe moments, keep flags short-lived and keep security on the server.
Detail: Flags are an interface with typed access and a fallback. The app starts with defaults, fetches asynchronously, and activates values at the next launch or navigation so the UI does not change mid-task. Each flag has an owner and a removal date. The state is attached to crash and analytics events. Kill switches control risky features. Values that grant access are always enforced by the backend, because a client can be modified.
Mistake: Leaving dozens of old flags in the code, so that nobody knows which combinations are tested.
Follow-up: How do you test both flag states? | How would you run an A/B experiment?

### What would you include in a mobile security baseline for a fintech app? {advanced}
Short: No embedded secrets, secure token storage, TLS with considered pinning, server-side authorisation, integrity checks verified by the server, and an incident plan.
Detail: Store tokens in the Keychain or Keystore, keep them short-lived and rotate refresh tokens. Use TLS only; consider public-key pinning with a backup pin and a remote kill switch. Block screenshots and the app switcher preview on sensitive screens, validate deep-link input, and avoid logging sensitive data. Use Play Integrity and App Attest, with verdicts verified on the server, for high-risk actions, and apply step-up authentication. Scan dependencies, harden the build, run a penetration test, and prepare revocation, forced update and key rotation procedures.
Mistake: Relying on root detection or obfuscation as the main defence.
Follow-up: How would you handle a leaked API key already in released binaries? | What are the privacy obligations around analytics data?
