---
id: sw-m10
module: sw-m10
title: Production iOS Engineering
blurb: Ship and operate iOS apps: crash reporting and symbolication, profiling memory, CPU, energy and network, security with pinning and data protection, App Store and TestFlight, CI/CD with Fastlane, monitoring and releases.
mins: 60
objectives: Collect, symbolicate and triage crash reports and reproduce production defects | Profile memory, CPU, energy and network use with Instruments and field metrics | Apply iOS security practices: certificate pinning, data protection and secure storage | Automate builds and releases with CI/CD and Fastlane and run staged, monitored rollouts
prereqs: sw-m09
links: Diagnosing issues using crash reports | https://developer.apple.com/documentation/xcode/diagnosing-issues-using-crash-reports-and-device-logs ;; TestFlight | https://developer.apple.com/testflight/ ;; Apple platform security | https://developer.apple.com/documentation/security ;; OWASP MASVS | https://mas.owasp.org
---
## Crash reporting

You need to know about crashes you cannot reproduce. Sources:

- **Xcode Organizer** (Crashes, Hangs, Energy, Disk Writes): aggregated, symbolicated reports from users who share diagnostics, with no SDK needed.
- **MetricKit** (`MXMetricManager`): the app receives daily metric payloads (launch time, hangs, memory, battery) and diagnostic payloads (crash, hang, CPU exception, disk write call stacks) that you can upload to your backend.
- **Third-party SDKs** (Firebase Crashlytics, Sentry, Bugsnag): real-time grouping, breadcrumbs, release tracking and alerts. They catch Mach exceptions and signals and uncaught Objective-C exceptions.

```swift
final class DiagnosticsSubscriber: NSObject, MXMetricManagerSubscriber {
    func didReceive(_ payloads: [MXDiagnosticPayload]) {
        for payload in payloads {
            let json = payload.jsonRepresentation()
            Task { try? await api.upload(diagnostics: json) }
        }
    }
    func didReceive(_ payloads: [MXMetricPayload]) { /* launch, hang rate, memory */ }
}
MXMetricManager.shared.add(DiagnosticsSubscriber())
```

Add context: app version and build, OS, device model, a breadcrumb trail of screens and key actions, and an anonymous user or session id. Respect privacy (no personal data in logs) and user consent, and avoid reporting everything (rate limit, sample). Swift runtime failures such as force unwrapping nil, array index out of range and `fatalError` appear as `EXC_BREAKPOINT` or `SIGTRAP`.

## Crash logs

A crash log (`.ips`) contains the exception type, the crashed thread's backtrace, other threads, loaded images and a **termination reason**. Read it top-down:

```
Exception Type:  EXC_BAD_ACCESS (SIGSEGV)      <- invalid memory access
Exception Type:  EXC_BREAKPOINT (SIGTRAP)      <- Swift runtime trap: nil unwrap, overflow, array bounds, fatalError
Exception Type:  EXC_CRASH (SIGABRT)           <- uncaught exception, abort(), assertion
Termination Reason: ... 0x8badf00d             <- watchdog: app took too long (launch, resume, background task)
Termination Reason: ... jetsam / memory limit  <- killed for using too much memory (no crash report from your code)
Crashed Thread: 0   Thread 0 name: Dispatch queue: com.apple.main-thread
```

Reading strategy: find the **crashed thread**, then the first frame in **your** module, read the exception subtype and the "Application Specific Information" (which often carries the Objective-C exception reason or fatal error message), check the OS and device, and look at what the other threads were doing (for races and deadlocks). Differentiate crashes (your bug) from **hangs** (main thread blocked), **watchdog** terminations, and **jetsam** (memory), because each needs a different fix.

## Symbolication

Raw crash logs contain **addresses**. **Symbolication** maps them to function names and lines using the **dSYM** produced by the build that shipped.

```bash
# find the dSYM matching a binary UUID
dwarfdump --uuid MyApp.app.dSYM
# symbolicate one address: load address from the crash log's image list, then
atos -arch arm64 -o MyApp.app.dSYM/Contents/Resources/DWARF/MyApp -l 0x104a00000 0x104a3f1c4
```

Practice: build with **Debug Information Format = DWARF with dSYM** in Release; archive and **keep the dSYMs for every released build** (Xcode Organizer or your CI artifact store, and upload them to your crash tool automatically in a build phase or Fastlane lane); verify UUIDs match, because a rebuild from the same source produces different UUIDs. Bitcode is gone, so dSYMs come from your own archive. Third-party frameworks need their dSYMs too. Missing dSYMs are the most common cause of unreadable production stacks.

## Instruments

For production defects reproduced locally, **Instruments** is the primary investigation tool (see the Testing lesson for the catalogue). For production readiness, profile a **Release build on a real, mid-range device** at the lowest supported OS version and on a throttled network, with realistic data volume (thousands of rows, large images, poor connectivity), and check cold launch, scrolling, memory after long sessions and background behaviour.

Instruments tips: use a **template** that combines Time Profiler, Allocations, Hangs and Network; add `OSSignposter` intervals around features; save trace files with the issue; compare before and after traces; and use **Points of Interest** to correlate your own events.

## Memory leak debugging

Production memory problems: leaks that grow with use, large images, caches without limits and jetsam terminations in the background.

Procedure:

1. Use the **Debug Memory Graph** or Instruments **Leaks**; mark generation (**Allocations**) before and after repeating a flow (open and close a screen 10 times).
2. Look at what **persisted** between generations and follow the retain path, which usually ends in a closure capturing `self`, a delegate that is strong, a Combine subscription stored on the wrong object, a Timer or NotificationCenter observer, or a cache.
3. Fix with `[weak self]`, weak delegates, cancelling tasks and subscriptions in `deinit`, bounded caches (`NSCache` with `countLimit` or `totalCostLimit`), and downsampled images.
4. Add a regression test that asserts deallocation.

```swift
let cache = NSCache<NSString, UIImage>()
cache.totalCostLimit = 64 * 1024 * 1024                              // bytes, using cost: width * height * 4
cache.setObject(image, forKey: key, cost: Int(image.size.width * image.size.height * image.scale * image.scale * 4))
```

Respond to memory warnings by purging caches, and watch **footprint** (what the system counts for jetsam) rather than only heap size.

## CPU profiling

Excess CPU causes sluggish UI, heat and battery drain.

- Record **Time Profiler** on a device, filter to the main thread for UI stalls, use **Invert Call Tree** and **Hide System Libraries** to find your heavy functions.
- **Hangs** instrument finds main-thread stalls over 250 ms; the Organizer reports hang rates in the field.
- Typical fixes: move work off the main actor (but not into unbounded task fan-out), cache computed values, avoid repeated sorting and formatting (reuse `DateFormatter`, `NumberFormatter` as they are expensive to create), batch updates, debounce, use efficient algorithms and data structures, and avoid per-frame work in `body`.

```swift
enum Formatters {
    static let currency: NumberFormatter = { let f = NumberFormatter(); f.numberStyle = .currency; f.locale = Locale(identifier: "en_IN"); return f }()
}
```

Verify improvements using the same trace scenario, and use `XCTCPUMetric` in performance tests to guard against regressions.

## Energy profiling

Battery use is a key quality metric. The largest consumers are **radio activity** (frequent small network requests keep the radio awake), **location** (continuous GPS), **CPU and GPU** work, **screen** brightness and animation, and **background activity**.

Tools: Xcode's **Energy gauge** and the Energy Log instrument, Organizer energy reports, MetricKit CPU and battery metrics. Guidance:

- Batch network requests and use `URLSession` discretionary and background sessions for non-urgent work.
- Stop location updates when unneeded and use the lowest accuracy that works.
- Avoid timers and polling; use push notifications and system schedulers (`BGTaskScheduler`).
- Pause animations and rendering off screen, reduce frame rates for non-critical animation.
- Respect **Low Power Mode** (`ProcessInfo.processInfo.isLowPowerModeEnabled`) by reducing refresh and prefetching.
- Do not keep the device awake (`isIdleTimerDisabled`) unnecessarily.

Test on a real device over a representative period, and compare with baselines per release.

## Network profiling

Inspect what your app sends and how long it takes.

- **Instruments Network** and **HTTP traffic**, Xcode's network gauge, `Console` and **Network Link Conditioner** (simulate 3G, lossy networks). Proxy tools such as Charles or Proxyman help inspect traffic in development (for your own app and test environments only).
- Measure with `URLSessionTaskMetrics`: DNS, connect, TLS, time to first byte and transfer sizes.
- Optimise: HTTP/2 or HTTP/3 connection reuse (one `URLSession`), compression, pagination and field selection, caching headers and ETags, image sizes via CDN parameters, request coalescing and cancellation of obsolete requests, and avoiding waterfalls by parallelising independent calls.

```swift
final class MetricsDelegate: NSObject, URLSessionTaskDelegate {
    func urlSession(_ s: URLSession, task: URLSessionTask, didFinishCollecting metrics: URLSessionTaskMetrics) {
        for t in metrics.transactionMetrics {
            if let start = t.requestStartDate, let end = t.responseEndDate { Telemetry.record("http.duration", end.timeIntervalSince(start)) }
        }
    }
}
```

Test poor-network behaviour: timeouts, retries, offline mode and large payloads.

## Security

Apply **OWASP MASVS** as a checklist. Core principles for iOS apps:

- **The server is the trust boundary:** never rely on client-side checks, and validate everything server-side.
- **No secrets in the binary:** API keys and credentials in the app can be extracted; use short-lived tokens issued after authentication, and restrict third-party keys by bundle id and usage.
- **Authenticate properly:** OAuth 2 with PKCE through `ASWebAuthenticationSession`, refresh token rotation, logout that revokes tokens, and App Attest or DeviceCheck for abuse resistance.
- **Transport security:** ATS (HTTPS) enabled, TLS 1.2 or newer, pinning where risk justifies it.
- **Data at rest:** Keychain for secrets, Data Protection for files, avoid logging sensitive data, and clear sensitive UI (screenshots in app switcher using a privacy overlay).
- **Input handling:** validate deep links, URL schemes, pasteboard data, web view content and extension inputs.
- **Hardening:** minimise permissions, strip debug code and symbols in release, review third-party SDKs and their privacy manifests, and consider jailbreak detection as a risk signal (it is bypassable).
- **Supply chain:** pin dependency versions, review updates and scan for known vulnerabilities.

## Certificate pinning

Pinning makes the app accept only specific certificates or public keys for your domain, defending against compromised certificate authorities and some man-in-the-middle setups.

```swift
final class PinningDelegate: NSObject, URLSessionDelegate {
    private let pinnedKeyHashes: Set<String>             // base64 SHA-256 of SubjectPublicKeyInfo: include a backup key

    init(pinnedKeyHashes: Set<String>) { self.pinnedKeyHashes = pinnedKeyHashes }

    func urlSession(_ session: URLSession, didReceive challenge: URLAuthenticationChallenge,
                    completionHandler: @escaping (URLSession.AuthChallengeDisposition, URLCredential?) -> Void) {
        guard challenge.protectionSpace.authenticationMethod == NSURLAuthenticationMethodServerTrust,
              let trust = challenge.protectionSpace.serverTrust,
              SecTrustEvaluateWithError(trust, nil),
              let chain = SecTrustCopyCertificateChain(trust) as? [SecCertificate] else {
            completionHandler(.cancelAuthenticationChallenge, nil); return
        }
        let matches = chain.contains { cert in
            guard let key = SecCertificateCopyKey(cert), let data = SecKeyCopyExternalRepresentation(key, nil) as Data? else { return false }
            return pinnedKeyHashes.contains(spkiHash(of: data))      // helper builds the SPKI header plus SHA-256; omitted for brevity
        }
        completionHandler(matches ? .useCredential : .cancelAuthenticationChallenge,
                          matches ? URLCredential(trust: trust) : nil)
    }
}
```

Operational risk is high: if the server rotates keys and the app does not know, **every user is locked out** until they update. Mitigate by pinning the **public key** (not the leaf certificate), including a **backup pin**, pinning an intermediate CA, planning rotations, and having a kill switch such as remote configuration or a pin-expiry policy. Apple also offers declarative pinning through the `NSPinnedDomains` Info.plist key (App Transport Security). Pinning does not stop a determined attacker who controls the device, so treat it as defence in depth. Verify API names such as `SecTrustCopyCertificateChain` against the OS versions you support.

## Data protection

**Data Protection** encrypts files using keys tied to the device passcode and states of the device. Protection classes (set with `FileProtectionType`):

| Class | Available |
|---|---|
| `.complete` | Only while the device is unlocked |
| `.completeUnlessOpen` | Files opened while unlocked remain accessible |
| `.completeUntilFirstUserAuthentication` | After first unlock until restart (default for most files) |
| `.none` | Always (avoid for sensitive data) |

```swift
try data.write(to: url, options: [.atomic, .completeFileProtection])
try FileManager.default.setAttributes([.protectionKey: FileProtectionType.complete], ofItemAtPath: url.path)
```

Be careful with background work: a `.complete` file cannot be read when the device is locked, so a background task might fail. SwiftData and Core Data store files can be protected through the persistent store options. Combine with minimal retention, exclusion from backups for derived data and a sign-out wipe.

## Secure storage

Pick the store by sensitivity:

| Data | Store |
|---|---|
| Tokens, passwords, keys | **Keychain** (with an appropriate accessibility class, optionally biometrics) |
| Small encrypted blobs or large sensitive data | Encrypt with a key stored in the Keychain (CryptoKit `AES.GCM`), then store the ciphertext in a file or database |
| Preferences | UserDefaults (non-sensitive only) |
| Re-creatable data | Caches directory |

```swift
import CryptoKit
func seal(_ plaintext: Data, key: SymmetricKey) throws -> Data {
    try AES.GCM.seal(plaintext, using: key).combined!               // nonce is generated for you
}
func open(_ sealed: Data, key: SymmetricKey) throws -> Data {
    try AES.GCM.open(try AES.GCM.SealedBox(combined: sealed), using: key)
}
```

Use CryptoKit rather than hand-written cryptography, generate keys randomly (or in the Secure Enclave for private keys), never hard-code keys, and store the key with an access control that fits the threat model. Wipe on logout and handle iCloud Keychain sync deliberately (`kSecAttrSynchronizable`).

## App Store deployment

The release path:

1. **Apple Developer Program** membership, the app record in **App Store Connect** (bundle id, name, SKU), and signing assets (certificates and provisioning profiles, or automatic signing).
2. **Archive** in Xcode or CI (`xcodebuild archive`, then export with an `ExportOptions.plist`) and upload through Xcode, the Transporter app, or `xcrun altool`-style tooling that Apple currently supports.
3. **Metadata:** description, screenshots for required device sizes, keywords, support and privacy policy URLs, age rating, category, and **App Privacy** details; localisations as needed.
4. **Compliance:** export compliance for encryption, a **privacy manifest** and required-reason API declarations, Sign in with Apple if you offer other social sign-ins (check current rules), in-app account deletion if you offer account creation, and in-app purchase rules where digital goods are sold.
5. **Review:** provide a demo account and notes; common rejections are crashes, incomplete features, unclear permission strings, missing privacy disclosures and guideline violations.
6. **Release:** manual, automatic, scheduled, and **phased release** (gradually rolls out automatic updates over seven days).

Requirements such as minimum Xcode and SDK versions change each year, so check the current submission requirements in App Store Connect before releasing.

## TestFlight

**TestFlight** distributes pre-release builds.

- **Internal testing:** up to 100 App Store Connect users, builds available quickly, no review.
- **External testing:** many more testers via email or public link, requires **Beta App Review** for the first build of a version.
- Builds expire after a fixed period, testers submit feedback and crash reports, and you can use test groups to stage who gets which build.
- Provide **What to Test** notes and use build numbers that increase monotonically.

Use TestFlight for release candidates, run your regression checklist, collect crash-free rates before promoting a build to the App Store by selecting that same build for submission. Check Apple's documentation for current tester and expiry limits.

## CI/CD

A pipeline for iOS needs macOS runners (GitHub Actions macOS, Xcode Cloud, Bitrise, or self-hosted Macs).

```yaml
# .github/workflows/ios.yml (outline)
name: iOS
on: { pull_request: {}, push: { tags: ["v*"] } }
jobs:
  test:
    runs-on: macos-latest
    steps:
      - uses: actions/checkout@v5
      - run: xcodebuild test -scheme Shop -destination 'platform=iOS Simulator,name=iPhone 16' -resultBundlePath TestResults
  release:
    if: startsWith(github.ref, 'refs/tags/v')
    needs: test
    runs-on: macos-latest
    steps:
      - uses: actions/checkout@v5
      - run: bundle install && bundle exec fastlane beta
        env:
          APP_STORE_CONNECT_API_KEY_ID: ${{ secrets.ASC_KEY_ID }}
          APP_STORE_CONNECT_API_ISSUER_ID: ${{ secrets.ASC_ISSUER_ID }}
          APP_STORE_CONNECT_API_KEY: ${{ secrets.ASC_KEY }}
```

Practices: build and test on every pull request, cache Swift package and derived data, pin the Xcode version, **never commit signing keys** (store them in the CI secret manager or use `fastlane match` with an encrypted repo), use App Store Connect API keys instead of personal passwords, derive build numbers from the pipeline, upload dSYMs and archives as artifacts, and make releases triggered by tags. Verify simulator names and runner images against what your CI provides, since they change.

## Fastlane

**Fastlane** automates iOS tasks through lanes written in Ruby: building (`gym`), signing (`match`), tests (`scan`), TestFlight (`pilot`), App Store submission (`deliver`), screenshots (`snapshot`) and dSYM upload.

```ruby
# fastlane/Fastfile
default_platform(:ios)
platform :ios do
  desc "Build and upload to TestFlight"
  lane :beta do
    setup_ci if ENV["CI"]
    api_key = app_store_connect_api_key(key_id: ENV["APP_STORE_CONNECT_API_KEY_ID"],
                                        issuer_id: ENV["APP_STORE_CONNECT_API_ISSUER_ID"],
                                        key_content: ENV["APP_STORE_CONNECT_API_KEY"])
    match(type: "appstore", readonly: true, api_key: api_key)
    increment_build_number(build_number: latest_testflight_build_number(api_key: api_key) + 1)
    build_app(scheme: "Shop", export_method: "app-store")
    upload_to_testflight(api_key: api_key, skip_waiting_for_build_processing: true)
    upload_symbols_to_crashlytics(dsym_path: lane_context[SharedValues::DSYM_OUTPUT_PATH])
  end
end
```

Keep lanes small and composable, store configuration in environment variables or the `Appfile`, run Fastlane through Bundler with a locked version, and treat action names and options as version-specific (verify against the Fastlane docs for your version). Alternatives include Xcode Cloud (built into Apple's tooling), plain `xcodebuild` scripts and Apple's `xcrun` tools.

## Production monitoring

Monitoring answers whether users are having a good experience.

- **Stability:** crash-free users and sessions by version, top crash signatures, hang rate, watchdog and jetsam terminations (Organizer and MetricKit).
- **Performance:** cold launch percentiles, time to interactive for key screens, hitch rate, memory footprint, battery and network latency per endpoint.
- **Business and funnel events:** sign-up, checkout and conversion with a documented event schema.
- **Logs and traces:** `os.Logger` with privacy annotations for local diagnostics, and distributed trace ids propagated to the backend.
- **Alerts and dashboards:** alert on regression in crash-free rate, launch time or API error rate per release; define service level objectives.

```swift
let logger = Logger(subsystem: "com.example.shop", category: "checkout")
logger.info("Order placed id=\(orderID, privacy: .public) user=\(userID, privacy: .private)")
```

Respect user privacy and consent (analytics opt-out, App Tracking Transparency where required), and sample high-volume events.

## Release management

- **Versioning:** a user-visible marketing version (`1.8.0`) and an ever-increasing build number.
- **Branching:** trunk-based development with short-lived branches, feature flags to merge incomplete work safely, and a release branch or tag for each submission (hotfixes cherry-picked with care).
- **Process:** code freeze, regression run, TestFlight release candidate, App Store submission, **phased release**, monitoring, then ramp to everyone or halt. Prepare **release notes** and a rollback strategy.
- **Rollback reality:** iOS cannot force a downgrade, so the real tools are **remote feature flags and kill switches**, server-side compatibility, phased release pausing, and a fast patch release (expedited review exists for critical fixes, subject to Apple's judgement).
- **Backend compatibility:** support several older app versions, show an **update prompt** for obsolete versions driven by remote config, and version your API.
- **Incident routine:** detect (alert), mitigate (flag off, pause phased release), diagnose (symbolicated crash, breadcrumbs), fix, verify in TestFlight, release, and run a blameless review.

## Summary

Production iOS engineering starts with visibility: crash reports from Organizer, MetricKit and an SDK, always paired with the dSYMs of each shipped build so stacks can be symbolicated and classified as crashes, hangs, watchdog or jetsam events. Profile memory, CPU, energy and network on release builds and real devices, and secure apps with server-side trust, Keychain and data protection, carefully managed pinning and no embedded secrets. Automate archives, TestFlight uploads and App Store delivery with CI and Fastlane, monitor stability and performance by release, and rely on phased releases and remote flags because iOS cannot be rolled back.

## Knowledge check

### What do you need to turn raw addresses in a crash log into function names?
- The provisioning profile
- The App Store screenshot
- [x] The dSYM that matches the build's UUID
- The Info.plist
Why: The dSYM contains debug symbols, and its UUID must match the binary that crashed.

### What does a `0x8badf00d` termination indicate?
- A memory limit was exceeded
- The user force quit the app
- [x] The watchdog killed the app for taking too long, for example during launch or a background task
- A certificate was invalid
Why: The system enforces time limits, so blocking the main thread at launch can trigger it.

### What is the largest operational risk of certificate pinning?
- It is slower than TLS
- It disables ATS
- [x] A server key rotation the app does not know about locks users out until they update
- It only works on Wi-Fi
Why: Pin public keys, include backups and have a remote disable or expiry strategy.

### How do you reduce the impact of a bad iOS release when you cannot roll back?
- Delete the app from the store
- Ask users to downgrade
- [x] Use phased release, remote feature flags or kill switches and a fast patched build
- Wait for Apple to fix it
Why: iOS cannot force a downgrade, so you control exposure and behaviour remotely.

### Where should an OAuth refresh token be kept?
- A plist in the bundle
- UserDefaults
- [x] The Keychain with an appropriate accessibility class
- A log file
Why: The Keychain is encrypted and protected by the OS, whereas the others are readable or extractable.

## Exercises

### Read a crash log {easy}
A crash shows `EXC_BREAKPOINT (SIGTRAP)` on thread 0 with the top app frame in `OrdersViewModel.load()` and the message "Unexpectedly found nil while unwrapping an Optional value". Diagnose and fix.
Input: the crash summary above
Expected: a safe replacement for the force unwrap
Complexity: O(1).
Hint: A Swift runtime trap, not a memory error.
Solution:
```swift
// Before
let id = response.order!.id

// After
guard let order = response.order else {
    state = .failed("The order is no longer available.")
    return
}
let id = order.id
```
Explain: `EXC_BREAKPOINT` or `SIGTRAP` from Swift usually means a runtime check failed (nil unwrap, bounds, overflow), not a corrupt pointer. The fix handles the absent value explicitly and gives the user an outcome. Add a unit test with a response lacking the order. Reference code, not executed here.

### Add an automated dSYM upload lane {medium}
Write a Fastlane lane that builds, archives and uploads dSYMs to your crash reporter only when the build succeeds.
Input: a release tag build
Expected: dSYMs uploaded with the build
Complexity: not applicable.
Hint: Use the `DSYM_OUTPUT_PATH` shared value after `build_app`.
Solution:
```ruby
lane :release do
  build_app(scheme: "Shop", export_method: "app-store")
  dsym = lane_context[SharedValues::DSYM_OUTPUT_PATH]
  upload_symbols_to_crashlytics(dsym_path: dsym)         # or the equivalent action of your crash tool
  upload_to_testflight(skip_waiting_for_build_processing: true)
end
```
Explain: The dSYM path is produced by `build_app`, and uploading it in the same lane guarantees every shipped build has symbols. Archive the dSYM zip as a CI artifact too in case the upload fails. Reference code, not executed here.

### Design a safe pinning rollout {hard}
Your backend certificate rotates every 90 days. Design a pinning strategy that avoids lockouts, and show how the app decides whether to enforce pinning.
Input: a planned key rotation in 30 days
Expected: a plan with backup pins, expiry and remote control
Complexity: not applicable.
Hint: Pin public keys, ship the next key early, and allow a remote switch.
Solution:
```swift
struct PinPolicy: Decodable {
    let enforce: Bool
    let validUntil: Date                     // after this, fall back to standard TLS evaluation
}

func shouldEnforcePinning(policy: PinPolicy?, now: Date = .now) -> Bool {
    guard let policy else { return true }          // no remote policy cached: use the built-in default
    return policy.enforce && now < policy.validUntil
}

let pins: Set<String> = [
    "base64-sha256-of-current-public-key",         // placeholders
    "base64-sha256-of-next-public-key",            // shipped at least one release BEFORE rotation
    "base64-sha256-of-backup-ca-key",
]
```
Explain: Pinning the public key lets you renew the certificate without changing pins, shipping the next key early means old versions survive the rotation, and a remote policy with an expiry gives a safe escape hatch. Fetch the policy over a path not subject to the pin, cache it, and monitor TLS failure rates per release to detect problems early. Reference code, not executed here.

## Interview

### How do you investigate a crash that only happens in production? {beginner}
Short: Symbolicate the report with the matching dSYM, read the crashed thread and exception type, and reproduce with the same OS, data and state.
Detail: Find the first frame in your code, read the exception subtype and breadcrumbs, check how many users and versions are affected, and look for patterns in OS or device. Reproduce using sanitizers, stress tests or the exact user data path, fix the root cause, add a test, and ship via staged rollout while watching crash-free rates.
Mistake: Guarding the crash site with a nil check without asking why the value was nil.
Follow-up: What if the dSYM is missing? | How do you tell a hang from a crash?

### How do you ship an iOS release safely? {intermediate}
Short: Automate the build, test and upload, validate in TestFlight, release in phases with monitoring, and keep remote flags to limit damage.
Detail: CI builds from a tag, runs tests, signs with managed credentials, uploads to TestFlight, and symbols go to the crash tool. A release candidate is tested internally and externally, then submitted and released with phased release. During the rollout watch crash-free rate, launch time and API errors, pausing the rollout or flipping flags if metrics regress. Prepare an expedited patch path.
Mistake: Testing a different build than the one submitted. Promote the same archive.
Follow-up: What is phased release? | How do you handle backend changes during a rollout?

### How would you secure the networking and storage of a banking-style iOS app? {advanced}
Short: Treat the server as the trust boundary, use PKCE OAuth, short-lived tokens in the Keychain, pinned public keys with a rotation plan, data protection, attestation and strict logging hygiene.
Detail: Do not embed secrets, authenticate with rotating tokens and optional biometric gating backed by Keychain access control, enforce TLS with key pinning and backups, encrypt sensitive local data with CryptoKit and file protection, minimise data retained and screen exposure, use App Attest and server risk checks, detect tampering as a signal rather than a guarantee, and follow OWASP MASVS with regular penetration testing and dependency review.
Mistake: Believing jailbreak detection or obfuscation makes the client trustworthy.
Follow-up: What does App Attest prove? | How would you handle certificate rotation?
