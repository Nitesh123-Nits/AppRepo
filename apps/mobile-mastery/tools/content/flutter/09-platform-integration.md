---
id: f-m09
module: f-m09
title: Advanced Platform Integration
blurb: Cross the Dart and native boundary with platform channels, then use device capabilities: camera, location, Bluetooth, NFC, push notifications, background work, deep links, permissions and files.
mins: 60
objectives: Write a MethodChannel and an EventChannel with matching Kotlin and Swift code | Wrap a native SDK or device feature behind a Dart interface that can be faked in tests | Request permissions correctly and handle denied and permanently denied outcomes | Choose the right mechanism for push, background work, deep links and file access
prereqs: f-m08
links: Platform channels | https://docs.flutter.dev/platform-integration/platform-channels ;; Android platform integration | https://docs.flutter.dev/platform-integration/android ;; iOS platform integration | https://docs.flutter.dev/platform-integration/ios ;; Deep linking | https://docs.flutter.dev/ui/navigation/deep-linking
---
## Platform channels

Flutter draws its own UI, but device features live in the Android and iOS SDKs. A **platform channel** is the message bridge between Dart and native code. Messages are asynchronous, serialised with the standard message codec, and each channel has a unique name.

```
Dart  <-- binary messages (StandardMessageCodec) -->  Kotlin/Java (Android) | Swift/Obj-C (iOS)
```

Supported types: `null`, `bool`, `int`, `double`, `String`, `Uint8List`, `List` and `Map` of those. Anything else, such as a model class, must be converted to a map first. Calls to native code are not on the Dart isolate: handle them asynchronously and do heavy native work off the platform main thread.

Before writing your own channel, search pub.dev: a maintained plugin usually exists. Write a channel when you must call a proprietary SDK or a missing API. For typed, generated channel code, the `pigeon` package creates matching Dart, Kotlin and Swift interfaces from one definition and removes string-typed mistakes.

## MethodChannel

A `MethodChannel` is request and response: Dart invokes a named method with arguments and awaits a result.

```dart
class BatteryService {
  static const _channel = MethodChannel('com.example.app/battery');

  Future<int?> level() async {
    try {
      return await _channel.invokeMethod<int>('getBatteryLevel');
    } on PlatformException catch (e) {
      throw DeviceException(e.code, e.message);
    } on MissingPluginException {
      return null; // not implemented on this platform, such as web or tests
    }
  }
}
```

Always catch `PlatformException` (an error sent from native code) and `MissingPluginException` (no handler registered). Keep channel names and method names as constants in one place, and wrap the channel in a class so the rest of the app depends on an interface. In widget tests, mock the channel with `TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler`.

## Native Android integration

On Android the handler is written in Kotlin (or Java) in `android/app/src/main/kotlin/.../MainActivity.kt`.

```kotlin
class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "com.example.app/battery")
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    "getBatteryLevel" -> {
                        val bm = getSystemService(Context.BATTERY_SERVICE) as BatteryManager
                        val level = bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)
                        if (level >= 0) result.success(level)
                        else result.error("UNAVAILABLE", "Battery level not available", null)
                    }
                    else -> result.notImplemented()
                }
            }
    }
}
```

Manifest entries (permissions, activities, intent filters) live in `AndroidManifest.xml`, and Gradle settings, SDK versions and dependencies in `android/app/build.gradle(.kts)`. Each `result` must be called exactly once. The handler runs on the main thread, so move slow work to a background thread or coroutine and call `result` from the main thread.

## Native iOS integration

On iOS the handler is Swift in `AppDelegate.swift`.

```swift
@main
@objc class AppDelegate: FlutterAppDelegate {
  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    GeneratedPluginRegistrant.register(with: self)
    let controller = window?.rootViewController as! FlutterViewController
    let channel = FlutterMethodChannel(name: "com.example.app/battery",
                                       binaryMessenger: controller.binaryMessenger)
    channel.setMethodCallHandler { call, result in
      guard call.method == "getBatteryLevel" else { return result(FlutterMethodNotImplemented) }
      UIDevice.current.isBatteryMonitoringEnabled = true
      let level = UIDevice.current.batteryLevel
      level < 0 ? result(FlutterError(code: "UNAVAILABLE", message: "Battery info unavailable", details: nil))
                : result(Int(level * 100))
    }
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }
}
```

Privacy usage strings (for example `NSCameraUsageDescription`) go in `Info.plist`, and capabilities such as push notifications or background modes in the Xcode target settings. Newer Flutter templates have changed the structure of the iOS entry point (scene-based lifecycle), so check the current documentation for the template your project uses. Building iOS requires macOS and Xcode.

## EventChannel

An `EventChannel` streams events from native to Dart: sensor readings, connectivity changes, location updates, Bluetooth notifications.

```dart
class ChargingStream {
  static const _events = EventChannel('com.example.app/charging');
  Stream<bool> get isCharging =>
      _events.receiveBroadcastStream().map((e) => e as bool);
}
```

```kotlin
EventChannel(messenger, "com.example.app/charging").setStreamHandler(object : EventChannel.StreamHandler {
    private var receiver: BroadcastReceiver? = null
    override fun onListen(args: Any?, sink: EventChannel.EventSink) {
        receiver = object : BroadcastReceiver() {
            override fun onReceive(c: Context, i: Intent) {
                val status = i.getIntExtra(BatteryManager.EXTRA_STATUS, -1)
                sink.success(status == BatteryManager.BATTERY_STATUS_CHARGING)
            }
        }
        registerReceiver(receiver, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
    }
    override fun onCancel(args: Any?) { unregisterReceiver(receiver); receiver = null }
})
```

`onListen` runs when Dart starts listening, and `onCancel` when it stops. Release native resources in `onCancel`, or you leak receivers and battery. Send events on the main thread.

## Native SDK integration

Third-party vendors (payment, KYC, maps, identity) often ship Android and iOS SDKs with no Flutter plugin. Steps:

1. Add the dependency: a Maven or Gradle line on Android, CocoaPods or Swift Package Manager on iOS.
2. Write a small native wrapper that exposes a few coarse operations (`startKyc(config)`, `onResult`), not the whole SDK.
3. Expose it through a MethodChannel (and EventChannel for progress), or Pigeon.
4. Wrap that in a Dart interface and map native errors to your `AppFailure` types.
5. Test the Dart side with a fake, and keep the real native path covered by a manual or integration test.

Keep the contract small and versioned, handle activity and view-controller lifecycles (results arrive via `onActivityResult` or the Activity Result API on Android), and document the SDK version and licence. Check whether a federated plugin or a plugin from the vendor exists first.

## Camera

The official `camera` package gives a live preview, photo and video capture; `image_picker` opens the system picker or camera app for a simple photo.

```dart
final cameras = await availableCameras();
final controller = CameraController(cameras.first, ResolutionPreset.medium, enableAudio: false);
await controller.initialize();
// In build(): CameraPreview(controller)
final XFile photo = await controller.takePicture();
// Always: await controller.dispose();
```

Request camera permission before initialising, dispose the controller when the screen goes away and when the app is paused, and downscale before upload. If you only need "pick or take one photo", `image_picker` is simpler and needs less permission handling because the system UI does the work.

## GPS and location

`geolocator` provides position and permission helpers.

```dart
Future<Position> currentPosition() async {
  if (!await Geolocator.isLocationServiceEnabled()) throw const LocationOff();
  var permission = await Geolocator.checkPermission();
  if (permission == LocationPermission.denied) {
    permission = await Geolocator.requestPermission();
  }
  if (permission == LocationPermission.denied || permission == LocationPermission.deniedForever) {
    throw const LocationDenied();
  }
  return Geolocator.getCurrentPosition(
    locationSettings: const LocationSettings(accuracy: LocationAccuracy.high),
  );
}
```

Ask for the least accurate and least frequent location that works: coarse is enough for "stores near me". Use `getPositionStream` for tracking and cancel it when finished, because continuous GPS is a major battery cost. Background location needs an extra, separately granted permission on both platforms, and store review will ask you to justify it. Platform behaviour for approximate location has changed across OS versions, so test on real devices.

## Bluetooth

For Bluetooth Low Energy (BLE) use a maintained package such as `flutter_blue_plus`. The flow is the same on both platforms: check that Bluetooth is on and permitted, scan, connect, discover services and characteristics, then read, write or subscribe.

```dart
await FlutterBluePlus.startScan(timeout: const Duration(seconds: 6));
FlutterBluePlus.scanResults.listen((results) { /* show devices */ });
// pick a device
await device.connect();
final services = await device.discoverServices();
final ch = services.expand((s) => s.characteristics).firstWhere((c) => c.uuid == heartRateUuid);
await ch.setNotifyValue(true);
ch.lastValueStream.listen((bytes) => handle(bytes));
```

Constraints: modern Android requires the nearby-devices Bluetooth permissions (and older versions tie scanning to location), iOS needs a usage description, connections drop, so handle reconnection, and writes have a size limit (the MTU). The package API changes between versions, so follow its README. Classic Bluetooth (for example serial printers) uses different, less portable plugins.

## NFC

NFC reads and writes tags. On Android it works in the foreground and in some background cases; on iOS reading tags requires the NFC capability, a usage description and a system sheet shown by the OS, and only supported devices can do it.

```dart
if (await NfcManager.instance.isAvailable()) {
  NfcManager.instance.startSession(onDiscovered: (tag) async {
    // read NDEF records from the tag
    await NfcManager.instance.stopSession();
  });
}
```

Verify the plugin version's API before you copy this, since it has changed. Always check availability, show a clear prompt, stop the session after use, and never trust tag data without validation. Payment-card emulation and secure-element access are not general plugin features.

## Push notifications

Push uses the platform services: Firebase Cloud Messaging (FCM) for Android, and for iOS Apple's APNs (FCM relays to it). The usual route is `firebase_messaging` plus `flutter_local_notifications` for foreground display.

```dart
final messaging = FirebaseMessaging.instance;
await messaging.requestPermission();                     // required on iOS and Android 13 and later
final token = await messaging.getToken();                // send to your backend, refresh on change
messaging.onTokenRefresh.listen(backend.registerDevice);

FirebaseMessaging.onMessage.listen(showLocalNotification);         // app in foreground
FirebaseMessaging.onMessageOpenedApp.listen(openFromNotification); // tapped while in background

@pragma('vm:entry-point')
Future<void> firebaseMessagingBackgroundHandler(RemoteMessage m) async {
  await Firebase.initializeApp();   // runs in its own isolate when the app is in the background
}
```

Send a **notification** message for display handled by the OS, or a **data** message for your code to process. Delivery is best effort, so never use push as the only way to receive important state. Create Android notification channels, handle the tapped-notification route when the app starts from terminated, and store tokens per device and clear them on sign-out.

## Background tasks

Mobile operating systems limit background work to protect battery, so work must be deferrable and survive being killed. Options:

- **WorkManager** (Android) and `BGTaskScheduler` (iOS), exposed through the `workmanager` plugin, for periodic or deferred jobs such as syncing. Timing is chosen by the OS and is not exact.
- **Foreground service** (Android) for visible, ongoing work such as navigation or a long upload. It shows a persistent notification.
- **Push-triggered work:** a data message wakes the app briefly.
- **Dart isolates** do not outlive the process, so they are not a background mechanism.

```dart
@pragma('vm:entry-point')
void callbackDispatcher() {
  Workmanager().executeTask((task, input) async {
    await syncPendingChanges();   // initialise only what this isolate needs
    return true;                  // false or an exception schedules a retry
  });
}
```

The background callback runs in a separate isolate with no widgets or shared memory, so initialise the database and clients again inside it. Do not promise exact timing on iOS.

## Deep linking

A deep link opens a specific screen from a URL. Two kinds:

- **Custom scheme:** `myapp://orders/42`. Easy, but any app can claim the scheme.
- **Verified links:** Android App Links and iOS Universal Links use `https://example.com/orders/42`, verified by files hosted on your domain (`assetlinks.json`, `apple-app-site-association`). They are secure and fall back to the website.

Declare the intent filter in `AndroidManifest.xml` and the associated domains capability on iOS. Recent Flutter versions deliver the link to the router for you. With `go_router` you describe routes and the router parses the URL:

```dart
final router = GoRouter(routes: [
  GoRoute(path: '/', builder: (c, s) => const Home()),
  GoRoute(path: '/orders/:id', builder: (c, s) => OrderScreen(id: s.pathParameters['id']!)),
]);
```

Treat link parameters as untrusted input: validate ids, require sign-in for protected screens and redirect after login. Test on a real device with `adb shell am start -a android.intent.action.VIEW -d "https://example.com/orders/42"`.

## App permissions

A permission has three outcomes you must handle: **granted**, **denied** (you may ask again), and **permanently denied** (the OS will not show the dialog again, so you must send the user to Settings).

```dart
Future<PermissionOutcome> ensureCamera() async {
  var status = await Permission.camera.status;
  if (status.isGranted) return PermissionOutcome.granted;
  status = await Permission.camera.request();
  if (status.isGranted) return PermissionOutcome.granted;
  if (status.isPermanentlyDenied) return PermissionOutcome.openSettings; // then call openAppSettings()
  return PermissionOutcome.denied;
}
```

Guidelines: ask in context, at the moment the feature is used, with a short explanation before the system dialog; ask for the minimum; let the feature degrade gracefully when denied; declare permissions in `AndroidManifest.xml` and usage strings in `Info.plist`. iOS removes unused code paths differently, and some `permission_handler` permissions must be enabled with build flags on iOS, so follow its setup page. Android and iOS add and change permissions each release, so re-test on every new OS version.

## File handling

Where files live matters:

- **App-specific directories** via `path_provider`: documents (kept, backed up), support, cache (may be cleared) and temporary. They need no permission.
- **User files** are selected through the system picker with `file_picker`, or `image_picker` for media, and returned as a path or bytes, so no broad storage permission is required.
- **Sharing and exporting** use the share sheet (`share_plus`) or a save dialog.

```dart
Future<File> saveReport(List<int> bytes) async {
  final dir = await getApplicationDocumentsDirectory();
  final file = File('${dir.path}/report-${DateTime.now().millisecondsSinceEpoch}.pdf');
  return file.writeAsBytes(bytes, flush: true);
}
```

Stream large files instead of loading them into memory, write to a temp file and rename for atomic updates, delete caches you create, and do not trust file names or contents from other apps. Android's scoped storage and iOS sandboxing restrict direct access to shared folders, which is why the picker route is the correct one. The `dart:io` file API is not available on the web.

## Summary

Platform channels connect Dart to Kotlin and Swift: a MethodChannel for calls, an EventChannel for streams, and Pigeon for typed code generation. Wrap every device feature or vendor SDK in a Dart interface so it can be faked and replaced. Handle permissions in all three outcomes, choose the lightest accurate location, release streams and controllers, use WorkManager or push for background work, verified links for deep linking, and the system picker for user files.

## Knowledge check

### Which statement about a `MethodChannel` call is correct?
- It blocks the Dart isolate until native code returns
- It can pass any Dart object, including model classes
- [x] It is asynchronous and supports only the standard codec types such as maps, lists and primitives
- It works only on Android
Why: The call returns a `Future` and messages use the standard message codec. Model objects must be converted to maps or generated with Pigeon.

### What should you do in `onCancel` of an EventChannel stream handler?
- Nothing, the system cleans up
- Restart the stream
- [x] Release native resources such as receivers and listeners
- Call `result.success(null)`
Why: `onCancel` runs when Dart stops listening. Unregistering receivers and sensors prevents leaks and battery drain.

### A user chose "Don't ask again" for the camera permission. What can the app do?
- Show the system dialog again
- Use the camera anyway
- [x] Explain why it is needed and send the user to the app's settings page
- Request the permission in a loop until granted
Why: A permanently denied permission cannot be requested again. The app can only guide the user to Settings and keep the feature degraded until it is granted.

### Why can a background callback not use objects created in your widgets?
- Widgets are deprecated
- Background code cannot use Dart
- [x] It runs in a separate isolate, so memory is not shared and it must initialise its own dependencies
- The OS deletes widgets when the app is closed
Why: Isolates do not share memory. A background callback starts fresh, so it needs to create its own database, clients and plugins.

### Why are verified app links preferred over a custom URL scheme for important links?
- They load faster
- They need no manifest configuration
- [x] Ownership of the domain is verified, so other apps cannot hijack the link, and the web page is a fallback
- They work without internet
Why: Any app can register a custom scheme. Android App Links and iOS Universal Links are tied to a domain you control through hosted verification files.

## Exercises

### A battery channel with error handling {easy}
Write the Dart side of a channel `com.example.app/battery` with a method `getBatteryLevel`, returning `int?`, mapping `PlatformException` to your own `DeviceException` and returning null when the plugin is missing.
Expected: A `BatteryService` that never throws a raw platform exception.
Hint: Two catch clauses, different exception types.
Solution:
```dart
class DeviceException implements Exception {
  DeviceException(this.code, this.message);
  final String code;
  final String? message;
}

class BatteryService {
  static const _channel = MethodChannel('com.example.app/battery');

  Future<int?> level() async {
    try {
      return await _channel.invokeMethod<int>('getBatteryLevel');
    } on PlatformException catch (e) {
      throw DeviceException(e.code, e.message);
    } on MissingPluginException {
      return null;
    }
  }
}
```
Explain: `PlatformException` carries a code and message set by the native side through `result.error`. `MissingPluginException` means no handler exists on that platform, which is expected on web and in unit tests. Callers handle one domain exception type. Reference code, not executed here.

### Permission flow as a pure function {medium}
Model the camera permission outcomes with a sealed class and write a function that, given a `PermissionStatus` and whether it is the first request, returns what the UI should do: proceed, ask, explain, or open settings.
Expected: Granted proceeds; denied asks (or explains after the first refusal); permanently denied opens settings.
Hint: Pure functions are easy to unit test without a device.
Solution:
```dart
sealed class PermissionAction { const PermissionAction(); }
class Proceed extends PermissionAction { const Proceed(); }
class Ask extends PermissionAction { const Ask(); }
class ExplainThenAsk extends PermissionAction { const ExplainThenAsk(); }
class OpenSettings extends PermissionAction { const OpenSettings(); }

PermissionAction decide(PermissionStatus status, {required bool askedBefore}) {
  if (status.isGranted || status.isLimited) return const Proceed();
  if (status.isPermanentlyDenied || status.isRestricted) return const OpenSettings();
  return askedBefore ? const ExplainThenAsk() : const Ask();
}
```
Explain: Separating the decision from the plugin call makes every branch testable by passing a status value. The UI maps each action to a dialog or a call to `openAppSettings()`. Reference code, not executed here.

### Stream a native event with cleanup {hard}
Expose an EventChannel `com.example.app/charging` as `Stream<bool>` in Dart, and describe in a comment which native callbacks acquire and release the receiver.
Expected: A broadcast stream that stops native work when the last listener cancels.
Hint: `receiveBroadcastStream` starts native listening on the first listener.
Solution:
```dart
class ChargingMonitor {
  static const _events = EventChannel('com.example.app/charging');

  // onListen (native): register the receiver when the first listener subscribes.
  // onCancel (native): unregister it when the last listener cancels.
  Stream<bool> get changes => _events
      .receiveBroadcastStream()
      .map((event) => event as bool)
      .distinct();
}
```
Explain: Dart calls `onListen` on the native side when the stream gets a listener, and `onCancel` when the subscription is cancelled. `distinct` drops repeated identical values. Forgetting the native cleanup would keep a broadcast receiver alive after the screen closes. Reference code, not executed here.

## Interview

### How do you call native code from Flutter? {beginner}
Short: Through platform channels: a MethodChannel for request and response, an EventChannel for streams, or Pigeon for typed code.
Detail: Dart sends a method name and arguments over a named channel; a handler in Kotlin or Swift runs and returns a result or error. Types are limited to the standard codec. The call is asynchronous, so slow native work must not block the main thread. Wrap the channel in a Dart service so the rest of the app is independent of it, and prefer an existing plugin when one is maintained.
Mistake: Passing custom objects directly, or forgetting to call `result` exactly once.
Follow-up: What is Pigeon? | How do you unit-test code that uses a channel?

### How do you handle permissions properly across Android and iOS? {intermediate}
Short: Ask in context, handle granted, denied and permanently denied, degrade gracefully and declare the entries in the manifests.
Detail: Check the status first, show a short explanation of why the permission is needed, then request it. If denied, keep the rest of the app working; if permanently denied, guide the user to Settings. Declare Android permissions in the manifest and iOS usage strings in `Info.plist`; a missing string crashes on iOS or is rejected in review. Request only the precision and duration needed (coarse location, while-in-use), because broad permissions harm conversion and may fail store review.
Mistake: Requesting every permission at launch.
Follow-up: How do you test permission flows? | What changed for notifications on recent Android versions?

### How would you build reliable background sync and notifications? {advanced}
Short: Use push to signal changes, WorkManager or BGTaskScheduler for deferred sync, and make everything idempotent and resumable.
Detail: Operating systems may delay or skip background work, so the app must tolerate it. A data push can trigger a short sync, a periodic task can catch up, and opening the app always reconciles. The background callback runs in its own isolate and has to initialise its dependencies again. Writes are queued with ids so retries are safe, and the work is short and respects battery limits. Track token registration per device, handle token refresh, and measure delivery and sync success in analytics.
Mistake: Assuming a periodic task runs at an exact time, or relying on push for correctness.
Follow-up: How do you debug a task that never ran on a specific phone? | What differs between FCM and APNs?
