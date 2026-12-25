---
id: sw-m07
module: sw-m07
title: iOS Platform Engineering
blurb: Integrate with the platform: app and scene lifecycle, background work, push with APNs, links, location, camera, photos, Bluetooth, maps, widgets, Live Activities, extensions, biometrics and privacy.
mins: 65
objectives: Explain app and scene lifecycle and what iOS allows in the background | Implement push notifications, universal links and deep links end to end | Use location, camera, photos, Bluetooth and maps with correct permission handling | Add widgets, Live Activities and extensions and protect data with biometrics and the Keychain
prereqs: sw-m06
links: App lifecycle | https://developer.apple.com/documentation/uikit/app-and-environment/managing-your-app-s-life-cycle ;; User Notifications | https://developer.apple.com/documentation/usernotifications ;; WidgetKit | https://developer.apple.com/documentation/widgetkit ;; Core Location | https://developer.apple.com/documentation/corelocation
---
## App lifecycle

An iOS app moves between states: **not running**, **inactive** (foreground, not receiving events, for example during a call), **active**, **background** (running briefly or with an allowed capability) and **suspended** (in memory but not executing). The system may terminate suspended apps at any time without notice, so persist state early.

In SwiftUI, use the `scenePhase` environment value; UIKit apps use `UIApplicationDelegate` callbacks.

```swift
@main struct ShopApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var delegate
    @Environment(\.scenePhase) private var phase
    var body: some Scene {
        WindowGroup { RootView() }
            .onChange(of: phase) { _, newPhase in
                switch newPhase {
                case .active: refreshIfStale()
                case .inactive: break
                case .background: saveDraft()
                @unknown default: break
                }
            }
    }
}

final class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        configureLogging(); return true       // keep launch work minimal
    }
}
```

Do minimal work at launch (it directly affects start-up time and the watchdog), save user data when entering the background, and never assume the app will get a "terminate" call.

## Scene lifecycle

Since iOS 13 the UI lifecycle belongs to **scenes** (`UIScene`): one app can have multiple windows on iPad, each with its own state. The app delegate handles process-level events and the scene delegate handles window-level events (connect, become active, resign, enter background, URL and user activity handling).

```swift
final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }
        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = UIHostingController(rootView: RootView())
        window?.makeKeyAndVisible()
        if let url = options.urlContexts.first?.url { Router.shared.open(url) }
    }
    func sceneDidEnterBackground(_ scene: UIScene) { /* save scene state */ }
    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) { /* universal links, Handoff */ }
}
```

Persist **per-scene state** with `NSUserActivity` or `@SceneStorage` so each window restores correctly. Keep global singletons out of scene state, because there can be several scenes alive.

## Background execution

iOS strictly limits background work to preserve battery. Mechanisms:

- **Finish a task briefly:** `beginBackgroundTask` gives a short window (typically around 30 seconds) to complete work like an upload.
- **Background tasks:** `BGAppRefreshTask` (short opportunistic refresh) and `BGProcessingTask` (longer work, can require power and network), scheduled with `BGTaskScheduler`. The system decides **when** to run them.
- **Background URLSession:** uploads and downloads continue in a system process and relaunch the app on completion.
- **Silent push** (`content-available`): hints that new data exists, throttled and not guaranteed.
- **Capabilities with ongoing execution:** audio playback, location updates, VoIP (with CallKit), Bluetooth accessories, external accessories. Each needs an entitlement and review justification.

```swift
BGTaskScheduler.shared.register(forTaskWithIdentifier: "com.example.refresh", using: nil) { task in
    task.expirationHandler = { /* cancel work */ }
    Task { await sync(); task.setTaskCompleted(success: true) }
    scheduleRefresh()
}
func scheduleRefresh() {
    let request = BGAppRefreshTaskRequest(identifier: "com.example.refresh")
    request.earliestBeginDate = Date(timeIntervalSinceNow: 15 * 60)
    try? BGTaskScheduler.shared.submit(request)
}
```

Never rely on background execution for correctness; design so the app is correct when it only runs in the foreground.

## Push notifications

Notifications come in two forms: **remote** (from your server through APNs) and **local** (scheduled on the device).

```swift
@MainActor
func requestPushAuthorisation() async {
    let center = UNUserNotificationCenter.current()
    let granted = (try? await center.requestAuthorization(options: [.alert, .badge, .sound])) ?? false
    if granted { UIApplication.shared.registerForRemoteNotifications() }
}

// AppDelegate
func application(_ app: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken token: Data) {
    let hex = token.map { String(format: "%02x", $0) }.joined()
    Task { try? await api.registerDevice(token: hex) }
}

// Local notification
let content = UNMutableNotificationContent()
content.title = "Order shipped"; content.body = "Arrives tomorrow"; content.sound = .default
let trigger = UNTimeIntervalNotificationTrigger(timeInterval: 5, repeats: false)
try await center.add(UNNotificationRequest(identifier: UUID().uuidString, content: content, trigger: trigger))
```

Implement `UNUserNotificationCenterDelegate` to show notifications in the foreground and to handle taps (routing to the right screen). Ask for permission **in context**, not at first launch; you get one system prompt, after which the user must change it in Settings. Use notification categories for actions, **Notification Service Extensions** to modify content (download media, decrypt), and provisional authorisation for quiet delivery.

## APNs

The **Apple Push Notification service** delivers pushes from your provider server to devices. The flow:

```
App -> registerForRemoteNotifications -> APNs returns device token
App -> sends token to your backend
Backend -> HTTP/2 request to APNs (token-based auth with a JWT signed by your .p8 key) -> APNs -> device
```

```json
{ "aps": { "alert": { "title": "Order shipped", "body": "Arrives tomorrow" }, "sound": "default", "badge": 1,
           "thread-id": "order-1042", "mutable-content": 1 },
  "orderId": 1042 }
```

Request headers include `apns-topic` (bundle id), `apns-push-type` (`alert`, `background`, `liveactivity`, and others), `apns-priority` (10 immediate, 5 power-conserving) and `apns-expiration`. Prefer **token-based authentication** (one `.p8` key for all apps, no yearly certificate expiry). Device tokens change, so refresh them at launch and remove tokens that APNs reports as invalid (`410 Unregistered`). Sandbox and production use different endpoints and tokens. Pushes are best-effort, not guaranteed or ordered, and payloads are limited in size (4 KB for most types), so send identifiers and fetch details. Never put secrets in payloads.

## Universal links

**Universal links** open your app from an `https` URL on your domain, falling back to the website if the app is not installed. They are secure because the domain proves the association.

1. Host `https://example.com/.well-known/apple-app-site-association` (JSON, served over HTTPS without redirects).
2. Add the **Associated Domains** capability with `applinks:example.com`.
3. Handle the URL in the app.

```json
{ "applinks": { "details": [ { "appIDs": ["TEAMID.com.example.shop"], "components": [ { "/": "/orders/*" } ] } ] } }
```

```swift
.onOpenURL { url in router.open(url) }                                   // SwiftUI
.onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { activity in     // alternative for web activity
    if let url = activity.webpageURL { router.open(url) }
}
```

Universal links are the preferred way to deep link from the web, email and messages. Treat the URL as **untrusted input**: validate the path and parameters before navigating or performing actions. Link behaviour is cached by the system, so test with fresh installs.

## Deep links

**Custom URL schemes** (`myapp://orders/42`) are simple but not unique (any app can claim a scheme) and show an error when the app is missing. Use them for internal flows or developer testing, and prefer universal links for public links.

```swift
// Info.plist URL Types: myapp
func open(_ url: URL) {
    guard let components = URLComponents(url: url, resolvingAgainstBaseURL: false) else { return }
    switch components.host {
    case "orders":
        if let id = Int(components.path.dropFirst()) { path = [.orders, .order(id)] }
    case "promo":
        let code = components.queryItems?.first { $0.name == "code" }?.value
        if let code, code.range(of: "^[A-Z0-9]{4,12}$", options: .regularExpression) != nil { applyPromo(code) }
    default: break
    }
}
```

A deep link router should handle the cold start (app launched by the link), warm start, authentication gating (remember the destination, sign in, then continue) and unknown links. Never perform sensitive actions (payments, deletions) automatically from a link.

## Location services

Location features require explicit user permission and a justification string in Info.plist (`NSLocationWhenInUseUsageDescription`). Request the least access you need: **When in Use** first, and **Always** only for genuine background needs.

Choose a precision and mode appropriate to the feature: standard updates (continuous, battery heavy), **significant-change** monitoring, region monitoring (geofences), visits, and the approximate-location option that users can select.

Battery and privacy guidance: stop updates when not needed, use `desiredAccuracy` that fits the use case, and explain why you need access before asking.

## Core Location

```swift
@MainActor @Observable
final class LocationModel: NSObject, CLLocationManagerDelegate {
    private let manager = CLLocationManager()
    private(set) var location: CLLocation?
    private(set) var status: CLAuthorizationStatus

    override init() {
        status = manager.authorizationStatus
        super.init()
        manager.delegate = self
        manager.desiredAccuracy = kCLLocationAccuracyHundredMeters
    }
    func request() { manager.requestWhenInUseAuthorization() }

    nonisolated func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        Task { @MainActor in
            status = manager.authorizationStatus
            if status == .authorizedWhenInUse || status == .authorizedAlways { manager.startUpdatingLocation() }
        }
    }
    nonisolated func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        Task { @MainActor in location = locations.last }
    }
}
```

Modern Swift also offers `CLLocationUpdate.liveUpdates()` as an `AsyncSequence` (iOS 17 and later) which is simpler. Handle denial and restriction gracefully (`.denied`, `.restricted`), provide a fallback such as manual address entry, and use `CLGeocoder` or MapKit search for geocoding.

## Camera

Camera access uses `AVFoundation` (custom capture) or `UIImagePickerController` and `PHPicker` for simple capture and selection. You need `NSCameraUsageDescription`.

```swift
func ensureCameraAccess() async -> Bool {
    switch AVCaptureDevice.authorizationStatus(for: .video) {
    case .authorized: return true
    case .notDetermined: return await AVCaptureDevice.requestAccess(for: .video)
    default: return false                           // denied or restricted: direct the user to Settings
    }
}

final class CameraService {
    let session = AVCaptureSession()
    private let output = AVCapturePhotoOutput()
    func configure() throws {
        session.beginConfiguration()
        defer { session.commitConfiguration() }
        guard let device = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back) else { throw CameraError.noDevice }
        let input = try AVCaptureDeviceInput(device: device)
        guard session.canAddInput(input), session.canAddOutput(output) else { throw CameraError.configuration }
        session.addInput(input); session.addOutput(output)
    }
}
```

Run `session.startRunning()` off the main thread (it blocks), show the preview with `AVCaptureVideoPreviewLayer` (wrapped in a `UIViewRepresentable`), handle interruptions (calls, multitasking), and test on a real device because the Simulator has no camera.

## Photos

Prefer the **system photo picker** (`PhotosPicker` in SwiftUI or `PHPickerViewController`), which runs out of process and **needs no library permission**: the app receives only the items the user selects.

```swift
import PhotosUI
struct AvatarPicker: View {
    @State private var item: PhotosPickerItem?
    @State private var image: Image?
    var body: some View {
        PhotosPicker("Choose photo", selection: $item, matching: .images)
            .onChange(of: item) { _, newItem in
                Task {
                    if let data = try? await newItem?.loadTransferable(type: Data.self), let ui = UIImage(data: data) {
                        image = Image(uiImage: ui)
                    }
                }
            }
    }
}
```

Only request full library access (`PHPhotoLibrary`) for apps that truly manage the library, and support **limited access** where the user shares selected photos. Saving to the library needs add-only authorisation (`NSPhotoLibraryAddUsageDescription`). Downsample large images before display to avoid memory spikes.

## Bluetooth

Bluetooth Low Energy (BLE) lets an app talk to peripherals such as sensors, wearables and medical devices. A device exposes **services** containing **characteristics** (values you read, write or subscribe to). You need `NSBluetoothAlwaysUsageDescription`, and the user is prompted on first use.

Design points: scan for specific service UUIDs (saves battery and gives the system more efficient scanning), handle disconnects and reconnection, throttle writes by the characteristic's constraints, and consider state restoration for long-lived connections. Background Bluetooth requires the appropriate capability.

## Core Bluetooth

```swift
final class HeartRateClient: NSObject, CBCentralManagerDelegate, CBPeripheralDelegate {
    private var central: CBCentralManager!
    private var peripheral: CBPeripheral?
    private let heartRateService = CBUUID(string: "180D")
    private let measurement = CBUUID(string: "2A37")

    override init() { super.init(); central = CBCentralManager(delegate: self, queue: nil) }

    func centralManagerDidUpdateState(_ c: CBCentralManager) {
        if c.state == .poweredOn { c.scanForPeripherals(withServices: [heartRateService]) }
    }
    func centralManager(_ c: CBCentralManager, didDiscover p: CBPeripheral, advertisementData: [String: Any], rssi: NSNumber) {
        peripheral = p; p.delegate = self; c.stopScan(); c.connect(p)
    }
    func centralManager(_ c: CBCentralManager, didConnect p: CBPeripheral) { p.discoverServices([heartRateService]) }
    func peripheral(_ p: CBPeripheral, didDiscoverServices error: Error?) {
        p.services?.forEach { p.discoverCharacteristics([measurement], for: $0) }
    }
    func peripheral(_ p: CBPeripheral, didDiscoverCharacteristicsFor s: CBService, error: Error?) {
        s.characteristics?.forEach { p.setNotifyValue(true, for: $0) }
    }
    func peripheral(_ p: CBPeripheral, didUpdateValueFor c: CBCharacteristic, error: Error?) {
        guard let data = c.value, data.count > 1 else { return }
        let bpm = Int(data[1])                       // simplified: the heart-rate format flags are not parsed
        print("bpm", bpm)
    }
}
```

The Core Bluetooth API is delegate-based, so wrap it in an actor or an `AsyncStream` for the rest of the app. The Simulator cannot do Bluetooth, so you need real hardware.

## Maps

MapKit has a SwiftUI API (`Map`, annotations, camera and interactive selection, in recent OS versions) as well as `MKMapView` for UIKit.

```swift
import MapKit
struct StoreMap: View {
    let stores: [Store]
    @State private var position: MapCameraPosition = .automatic
    @State private var selection: Store.ID?
    var body: some View {
        Map(position: $position, selection: $selection) {
            UserAnnotation()
            ForEach(stores) { store in
                Marker(store.name, systemImage: "bag", coordinate: store.coordinate).tag(store.id)
            }
        }
        .mapControls { MapUserLocationButton(); MapCompass() }
    }
}

func directions(to destination: MKMapItem) async throws -> MKRoute? {
    let request = MKDirections.Request()
    request.source = .forCurrentLocation()
    request.destination = destination
    request.transportType = .automobile
    return try await MKDirections(request: request).calculate().routes.first
}
```

MapKit offers search (`MKLocalSearch`), directions, look around and offline-friendly caching. For huge numbers of annotations use clustering. Check the OS availability of newer SwiftUI map APIs against your deployment target.

## Widgets

**WidgetKit** shows glanceable content on the Home Screen, Lock Screen and StandBy. A widget is a SwiftUI view driven by a **timeline** of entries that the system renders on a schedule, not a running app.

```swift
struct OrderEntry: TimelineEntry { let date: Date; let status: String }

struct OrderProvider: TimelineProvider {
    func placeholder(in context: Context) -> OrderEntry { OrderEntry(date: .now, status: "Packed") }
    func getSnapshot(in context: Context, completion: @escaping (OrderEntry) -> Void) { completion(placeholder(in: context)) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<OrderEntry>) -> Void) {
        Task {
            let status = await SharedStore.latestOrderStatus()
            let next = Calendar.current.date(byAdding: .minute, value: 30, to: .now)!
            completion(Timeline(entries: [OrderEntry(date: .now, status: status)], policy: .after(next)))
        }
    }
}

struct OrderWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "OrderWidget", provider: OrderProvider()) { entry in
            Text(entry.status).containerBackground(.fill.tertiary, for: .widget)
        }
        .configurationDisplayName("Order status")
        .supportedFamilies([.systemSmall, .accessoryRectangular])
    }
}
```

Widgets share data with the app through an **App Group** container, have a limited refresh budget (`WidgetCenter.shared.reloadTimelines(ofKind:)` helps), cannot run arbitrary code or show scrolling or video, and open the app via deep links or interactive `Button` and `Toggle` with App Intents on recent systems. Newer APIs such as `AppIntentTimelineProvider` are the current configuration approach; check the documentation for your target.

## Live Activities

**Live Activities** show real-time, glanceable state on the Lock Screen and in the Dynamic Island (delivery progress, sports scores, timers). They are started by the app (ActivityKit), updated by the app or by **push updates** through APNs, and end after a limited time.

```swift
struct DeliveryAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable { var status: String; var etaMinutes: Int }
    var orderID: Int
}

let attributes = DeliveryAttributes(orderID: 1042)
let state = DeliveryAttributes.ContentState(status: "Out for delivery", etaMinutes: 18)
let activity = try Activity.request(attributes: attributes,
                                    content: .init(state: state, staleDate: nil),
                                    pushType: .token)          // receive a token to update via APNs
// later
await activity.update(.init(state: .init(status: "Arriving", etaMinutes: 2), staleDate: nil))
await activity.end(nil, dismissalPolicy: .immediate)
```

The UI lives in the widget extension with `ActivityConfiguration` and regions of the Dynamic Island. Updates have size limits and budgets, the user can disable Live Activities, and the exact limits and APIs evolve between iOS releases, so verify against current documentation.

## App extensions

Extensions run **in a separate process** with tight memory limits and a restricted API surface. Types include widgets, share, action and keyboard extensions, notification service and content extensions, Siri and App Intents, and Safari or content blockers.

```
App target  <->  App Group container (shared files, UserDefaults suite, Keychain access group)  <->  Extension target
```

Rules: share code through a framework or Swift package, share data via App Group and keychain access groups, keep memory low (a share extension can be killed above a small budget), and avoid APIs marked unavailable in extensions (`UIApplication.shared`). Each extension is signed and entitled separately, and it needs its own Info.plist and capabilities.

## Local authentication

The **LocalAuthentication** framework verifies the device owner with biometrics or the passcode.

```swift
import LocalAuthentication

func authenticate(reason: String) async -> Bool {
    let context = LAContext()
    context.localizedFallbackTitle = "Use passcode"
    var error: NSError?
    guard context.canEvaluatePolicy(.deviceOwnerAuthentication, error: &error) else { return false }
    return (try? await context.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: reason)) ?? false
}
```

`.deviceOwnerAuthenticationWithBiometrics` allows only biometrics, while `.deviceOwnerAuthentication` falls back to the passcode. A boolean result from `evaluatePolicy` is **a UI gate that can be bypassed on a compromised device**, so for real protection store secrets in the Keychain with an access control that requires user presence, so the OS enforces it.

## Face ID

Face ID requires `NSFaceIDUsageDescription` in Info.plist, otherwise authentication fails. Check `context.biometryType` (`.faceID`, `.touchID`, `.opticID`, `.none`) to choose accurate wording and icons. Handle the errors: `.userCancel`, `.userFallback`, `.biometryLockout` (too many failures), `.biometryNotEnrolled` and `.biometryNotAvailable`.

Design guidance: do not nag, authenticate at meaningful moments (opening a vault, approving a transfer), offer a passcode fallback, and never treat biometrics as a replacement for server-side authentication.

## Touch ID

Touch ID uses the same `LAContext` API as Face ID, so one implementation covers all biometric types. Devices differ (Touch ID on some iPhones and iPads, Face ID on others, Optic ID on Apple Vision Pro), so branch on `biometryType` only for labels. Fingerprint templates never leave the Secure Enclave, and apps never receive biometric data, only a success or failure result.

```swift
switch context.biometryType {
case .faceID: label = "Unlock with Face ID"
case .touchID: label = "Unlock with Touch ID"
case .opticID: label = "Unlock with Optic ID"
default: label = "Unlock with passcode"
}
```

## Keychain

For biometric-protected secrets, combine the Keychain with access control.

```swift
let access = SecAccessControlCreateWithFlags(nil, kSecAttrAccessibleWhenPasscodeSetThisDeviceOnly, .biometryCurrentSet, nil)!
let query: [String: Any] = [
    kSecClass as String: kSecClassGenericPassword,
    kSecAttrAccount as String: "vault-key",
    kSecValueData as String: secretData,
    kSecAttrAccessControl as String: access,
]
let status = SecItemAdd(query as CFDictionary, nil)

// Reading triggers the Face ID or Touch ID prompt automatically
let read: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrAccount as String: "vault-key",
                           kSecReturnData as String: true, kSecUseOperationPrompt as String: "Unlock your vault"]
```

`.biometryCurrentSet` invalidates the item if fingerprints or faces change, which is safer for high-value secrets but needs a recovery path. Share items between app and extensions with a **keychain access group**. Prefer storing a refresh token or encryption key here and the data itself encrypted elsewhere. Verify exact constant names in the Security framework documentation when adopting.

## Privacy and permissions

Apple enforces privacy through permission prompts, usage-description strings, App Store review and **privacy manifests**.

- **Usage descriptions** (Info.plist) are mandatory for protected resources (camera, microphone, location, contacts, photos, Bluetooth, tracking); the app crashes without them.
- **Ask in context** with a pre-prompt explaining the benefit, and handle `.denied` by explaining and linking to Settings via `UIApplication.openSettingsURLString`.
- **Minimise data:** use the photo picker, approximate location and on-device processing where possible.
- **App Tracking Transparency:** required before tracking users across other companies' apps and sites (`ATTrackingManager`).
- **Privacy manifest** (`PrivacyInfo.xcprivacy`) declares data collection and **required-reason APIs** (for example file timestamp, user defaults, disk space APIs) for the app and third-party SDKs, and the App Store enforces it. Fill in **App Privacy** nutrition labels accurately in App Store Connect.
- **Regulations:** account deletion within the app is required if the app supports account creation, plus compliance with laws such as GDPR and India's DPDP Act.

Treat privacy as a design constraint: collect only what you need, store it securely, and be transparent.

## Summary

Handle the app and scene lifecycle by persisting state early and keeping launch light, and treat background execution as opportunistic (BGTaskScheduler, background URLSession, push hints). Push uses APNs with token-based auth and device tokens synced to your backend, and universal links and validated deep links route users into the app. Use Core Location, AVFoundation, the photo picker, Core Bluetooth and MapKit with least privilege and graceful denial handling. Widgets, Live Activities and extensions run as separate processes sharing data through App Groups. Biometrics gate access, but real protection comes from Keychain access control, and privacy manifests and usage strings are mandatory.

## Knowledge check

### Why should an app avoid relying on a "will terminate" callback to save data?
- The callback is slow
- It is only for macOS
- [x] A suspended app can be terminated by the system without any callback
- Saving is forbidden
Why: Persist data when entering the background or as it changes.

### Which photo access approach needs no library permission?
- PHPhotoLibrary full access
- Direct file system access
- [x] The system photo picker (PhotosPicker or PHPicker)
- AVCaptureSession
Why: The picker runs out of process and returns only user-selected items.

### Why are universal links preferred over custom URL schemes for public links?
- They are shorter
- They need no server
- [x] The domain verifies the app association and the link falls back to the website
- They bypass the review
Why: Any app can claim a custom scheme, but universal links require an association file on your domain.

### What does `.biometryCurrentSet` in Keychain access control do?
- Allows any fingerprint forever
- Disables the passcode
- [x] Invalidates the item if the enrolled biometrics change
- Syncs the item to iCloud
Why: It binds the secret to the current biometric enrolment, which is stricter and needs a recovery path.

### How does a widget get updated content?
- It runs continuously in the background
- It opens a WebSocket
- [x] It provides a timeline of entries that the system renders on a schedule and reload requests
- It shares the app's memory
Why: Widgets are snapshots driven by timelines within a refresh budget.

## Exercises

### Request camera permission correctly {easy}
Write `cameraStatus()` that returns a user-facing message for each authorisation state, requesting permission when undetermined.
Input: `.notDetermined`
Expected: the system prompt is shown, then true or false is returned
Complexity: O(1).
Hint: `AVCaptureDevice.authorizationStatus(for:)`.
Solution:
```swift
enum CameraAccess { case granted, denied(message: String) }

func cameraAccess() async -> CameraAccess {
    switch AVCaptureDevice.authorizationStatus(for: .video) {
    case .authorized: return .granted
    case .notDetermined:
        return await AVCaptureDevice.requestAccess(for: .video) ? .granted : .denied(message: "Camera access was declined.")
    case .denied: return .denied(message: "Enable Camera access in Settings to scan codes.")
    case .restricted: return .denied(message: "Camera access is restricted on this device.")
    @unknown default: return .denied(message: "Camera is unavailable.")
    }
}
```
Explain: Each state needs a different response, and `denied` cannot show the prompt again, so the user is directed to Settings. Include `NSCameraUsageDescription` or the app will crash. Reference code, not executed here.

### Validate a deep link safely {medium}
Write `route(from:)` that maps `https://example.com/orders/42` to `.order(42)` and rejects other hosts, non-numeric ids and unknown paths.
Input: `https://evil.com/orders/42` and `https://example.com/orders/abc`
Expected: `nil` for both
Complexity: O(1).
Hint: Validate scheme, host and path components.
Solution:
```swift
enum DeepLink: Equatable { case order(Int), home }

func route(from url: URL) -> DeepLink? {
    guard url.scheme == "https", url.host == "example.com" else { return nil }
    let parts = url.pathComponents.filter { $0 != "/" }
    switch parts.count {
    case 0: return .home
    case 2 where parts[0] == "orders":
        guard let id = Int(parts[1]), id > 0 else { return nil }
        return .order(id)
    default: return nil
    }
}
```
Explain: Links are untrusted input, so the function whitelists the host and parses ids strictly. Returning nil lets the caller fall back to the home screen. Reference code, not executed here.

### Design a push registration flow {hard}
Describe and sketch the client logic that keeps a backend's device-token table correct across reinstalls, token changes, logout and multiple users on one device.
Input: user A logs out and user B logs in on the same device
Expected: the token is associated only with B afterwards
Complexity: not applicable.
Hint: Tokens identify device and app, not user, so the server needs an explicit association step on login and logout.
Solution:
```swift
@MainActor
final class PushRegistrar {
    private var lastToken: String?
    func didReceive(token: String) { lastToken = token; Task { await syncIfSignedIn() } }

    func syncIfSignedIn() async {
        guard let token = lastToken, session.isSignedIn else { return }
        try? await api.registerDevice(token: token, userID: session.userID)       // server upserts (token -> user)
    }
    func willSignOut() async {
        if let token = lastToken { try? await api.unregisterDevice(token: token) }  // stop sending A's pushes
        UIApplication.shared.unregisterForRemoteNotifications()
    }
}
// Server: unique index on token; on registration, remove the token from any other user, upsert for the new user;
// on APNs 410 Unregistered, delete the token.
```
Explain: A device token is tied to the app on that device, not to a person, so the server must reassign it on each login and remove it on logout. Calling `registerForRemoteNotifications` at launch refreshes changed tokens, and APNs feedback (410) cleans stale ones. Reference code, not executed here.

## Interview

### What background execution options does iOS offer? {beginner}
Short: Brief tasks after leaving the foreground, BGTaskScheduler refresh and processing tasks, background URLSession, silent pushes and special modes like audio and location.
Detail: iOS decides when opportunistic tasks run based on usage, battery and network, so they are not guaranteed. Background URLSession continues transfers out of process. Special capabilities (audio, VoIP, location, Bluetooth) allow longer execution but need justification. Design the app to be correct without background work.
Mistake: Expecting a timer or a thread to keep running after the app is suspended.
Follow-up: What does `setTaskCompleted` do? | How do silent pushes behave under low power mode?

### Walk through how a remote push gets to a device and opens the right screen. {intermediate}
Short: The app registers with APNs, sends the token to the backend, the backend posts to APNs, and the notification delegate routes the tap.
Detail: Request authorisation, call `registerForRemoteNotifications`, send the token to your server, which authenticates to APNs with a JWT from your `.p8` key and sends HTTP/2 requests with topic and payload. On tap, `UNUserNotificationCenterDelegate` receives the response and the payload identifiers are passed to the router, which validates and navigates (handling cold start too).
Mistake: Sending large data or secrets in the payload instead of identifiers.
Follow-up: What is a notification service extension for? | How do you handle token invalidation?

### How would you secure a feature behind Face ID? {advanced}
Short: Store the secret in the Keychain with biometric access control so the OS enforces the check, instead of relying on a boolean from LocalAuthentication.
Detail: A bare `evaluatePolicy` result is only a UI gate. Create a Keychain item with `SecAccessControl` requiring user presence or the current biometric set, so that reading it triggers the prompt and the Secure Enclave controls access. Add a fallback and a recovery path, handle lockout, and keep server-side authorisation as the real control. Never receive or store biometric data.
Mistake: Gating a screen with `evaluatePolicy` while keeping the token in plain `UserDefaults`.
Follow-up: What happens when the user adds a new fingerprint? | How do you handle jailbroken devices?
