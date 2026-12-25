---
id: rn-m08
module: rn-m08
title: Enterprise and Production
blurb: Run React Native at scale: architecture and monorepos, design systems, native SDKs and custom modules, observability and crash analysis, security, OTA updates, release management and incident debugging.
mins: 60
objectives: Design a large-scale React Native architecture and monorepo with clear ownership | Build a design system and ship a native SDK or custom module for other teams | Instrument production with crash reporting, tracing and release health, and analyse crashes | Apply mobile security, OTA update rules, staged releases and an incident-response routine
prereqs: rn-m07
links: Security | https://reactnative.dev/docs/security ;; Expo EAS Update | https://docs.expo.dev/eas-update/introduction/ ;; Sentry for React Native | https://docs.sentry.io/platforms/react-native/ ;; OWASP MASVS | https://mas.owasp.org
---
## Large-scale application architecture

At enterprise scale the hard problems are organisational: many teams, one app, one store listing. The architecture mirrors team boundaries.

- **Shell and features:** a thin app shell (navigation, auth session, configuration, feature flags, telemetry) hosts **feature modules** owned by teams. Features expose a small public API, and the shell composes them.
- **Layers inside a feature:** UI, presentation hooks or view models, domain logic (pure TypeScript), and data (API clients, cache, persistence), with dependencies pointing inwards, the same way a Spring service layers controller, service and repository.
- **Contracts:** a typed API client generated from OpenAPI or GraphQL schemas, shared event names and analytics schemas, and versioned configuration.
- **Feature flags and remote config** decouple deployment from release, allow staged rollout and give a kill switch.
- **Decision records:** write ADRs for choices such as the state library, the navigation framework and the testing strategy so new engineers understand why.

```text
App shell (navigation, auth, flags, telemetry)
  |- feature-orders   --> design-system, api-client
  |- feature-payments --> design-system, api-client
  |- feature-profile  --> design-system
api-client --> network + auth interceptors
```

## Monorepos

A monorepo keeps the app, shared packages and tooling in one repository, which makes cross-cutting changes atomic.

- **Workspaces:** npm, Yarn or pnpm workspaces, with **Turborepo** or **Nx** for task graphs and local and remote caching.
- **Layout:** `apps/` for deployable apps (consumer app, internal app, storybook), `packages/` for libraries (ui, api-client, config, eslint-config, tsconfig).
- **Versioning:** internal packages can use `workspace:*` and not be published; if external teams consume them, use Changesets for versioning and changelogs.
- **Metro and native:** Metro needs to resolve symlinked workspace packages (current Expo SDKs configure monorepos automatically, bare projects set `watchFolders` and `resolver.nodeModulesPaths`). Pin one `react` and one `react-native` version across the repo.
- **CI:** build and test only affected packages (`turbo run test --filter=...[origin/main]`), cache aggressively and enforce `CODEOWNERS` per directory.

Trade-offs: a monorepo brings tooling and CI complexity; with one team and one app a simple repository is better.

## Enterprise design systems

A design system gives consistent, accessible UI and speeds up teams.

- **Tokens first:** colours, spacing, typography, radii, elevation and motion as typed tokens, with light and dark themes and semantic names (`surface`, `onSurface`, `danger`) rather than raw values.
- **Components:** primitives (Box, Text, Pressable) then composed components (Button, Input, Sheet, Card) with variants, states and accessibility built in (roles, labels, minimum 44 pt touch targets, dynamic type).
- **Tooling:** Storybook for React Native, visual regression tests, a published package with semantic versioning and a changelog, and documentation with usage guidelines.
- **Governance:** a small core team, a contribution process, deprecation policy and usage metrics (which components, which versions).
- **Cross-platform:** the same tokens can feed web, iOS-native and Android-native design systems.

```ts
export const theme = {
  color: { surface: "#ffffff", onSurface: "#111827", primary: "#0d9488", danger: "#dc2626" },
  space: { xs: 4, sm: 8, md: 16, lg: 24 },
} as const;

export function Button({ title, variant = "primary", onPress, disabled }: ButtonProps) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }} onPress={onPress} disabled={disabled}
      style={({ pressed }) => [styles.base, styles[variant], pressed && styles.pressed, disabled && styles.disabled]}>
      <Text style={styles.label}>{title}</Text>
    </Pressable>
  );
}
```

## Native SDK development

Sometimes you ship **a native SDK** (a payments SDK, a camera pipeline, a vendor library) that React Native apps wrap or that you also deliver to native apps.

- Write the core in **Kotlin** and **Swift** (or shared C++ or Kotlin Multiplatform where it pays off), with a stable public API and semantic versioning.
- Publish artefacts: an **AAR** through Maven for Android, and an **XCFramework** through Swift Package Manager or CocoaPods for iOS.
- Wrap it with a **TurboModule** (or a Fabric component for UI) and keep the wrapper thin: map types, forward calls, surface errors consistently.
- Document minimum OS versions, permissions, thread-safety, and lifecycle (initialisation, teardown).
- Provide a sample app and integration tests, and manage breaking changes with deprecation periods.

Design the SDK's API for native first (idiomatic Kotlin and Swift) and the JavaScript API second, so each platform feels natural.

## Custom native modules

For app-specific native capabilities, create a **custom native module** inside the repository or as a library package.

1. Define the typed **spec** in TypeScript (`NativeXxx.ts`) with `TurboModuleRegistry.getEnforcing`.
2. Configure **codegen** in `package.json` (`codegenConfig`) so it generates native interfaces.
3. Implement in Kotlin and Swift (or Objective-C++), conforming to the generated interfaces.
4. Return **Promises** for async work and run heavy work off the main thread; send events with an emitter for streams.
5. Test the TypeScript API with Jest mocks and the native code with native unit tests; add an example app.
6. Publish as a library with `create-react-native-library` conventions, or keep it local to the app.

```ts
// NativeBiometricVault.ts
import { TurboModule, TurboModuleRegistry } from "react-native";
export interface Spec extends TurboModule {
  store(key: string, value: string): Promise<void>;
  read(key: string): Promise<string | null>;
}
export default TurboModuleRegistry.getEnforcing<Spec>("BiometricVault");
```

Prefer a maintained community library or an Expo module before writing your own; every custom module is code you maintain across React Native upgrades.

## Production observability

Observability answers "what is happening on devices I cannot see".

- **Crash and error reporting** (Sentry, Firebase Crashlytics, Bugsnag): JavaScript errors, native crashes and ANRs, with release and build tags, breadcrumbs and user context (never personal data you should not store).
- **Performance tracing:** app start time, screen load, slow and frozen frames, network spans, with a distributed trace ID passed to your backend so a slow screen can be followed to a slow service.
- **Release health:** crash-free sessions and users per release, adoption curves and regressions after a rollout.
- **Structured logging and analytics events** with a schema and a sampling policy, and privacy filters.
- **Alerts and SLOs:** crash-free rate, cold-start p90, API error rate by endpoint; alert on regressions and tie them to the release or flag that changed.

```ts
Sentry.init({
  dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
  release: `${appVersion}+${buildNumber}`,
  environment: __DEV__ ? "development" : "production",
  tracesSampleRate: 0.1,
  beforeSend: event => scrub(event),           // remove tokens and personal data
});
```

Verify option names against the current SDK documentation, because monitoring SDKs change frequently.

## Crash analysis

A crash report is only useful when it is symbolicated and grouped.

- **JavaScript:** upload **source maps** for every release, because Hermes stacks refer to bytecode. Group by error type and top frame, check the release and device distribution, and read the breadcrumbs for the user's path.
- **Android native:** upload ProGuard or R8 **mapping files** and native debug symbols. Look at the exception, the thread, and ANR traces for main-thread blocks.
- **iOS native:** upload **dSYMs**; read the exception type (`EXC_BAD_ACCESS`, `EXC_CRASH` with a watchdog termination code `0x8badf00d`), the crashed thread and the frame where your code appears.
- **Triage:** rank by affected users and severity, determine if it is a regression (first seen in release N), reproduce using the device, OS and breadcrumbs, then fix, add a test, and verify with release health.
- **Out-of-memory** and background terminations leave no crash report, so track them with session and memory-warning signals.

## App security

Follow **OWASP MASVS** and the mobile security testing guide. For React Native:

- **Never ship secrets** in the bundle or environment variables prefixed for the client; anything in the app can be extracted. Use short-lived tokens issued by your backend.
- **Storage:** tokens in Keychain or Keystore (`expo-secure-store`, `react-native-keychain`); not in AsyncStorage. Encrypt local databases that hold sensitive data.
- **Transport:** HTTPS only, and consider certificate or public-key pinning for high-risk apps with a rotation plan, because pinning errors lock users out.
- **Authentication:** OAuth with PKCE via the system browser, biometric gating for sensitive actions, token refresh with rotation and revocation.
- **Code and runtime:** obfuscation and R8 shrinking (a deterrent, not protection), root and jailbreak signals as risk inputs, Play Integrity and App Attest for device and app attestation, screen-capture protection for sensitive screens.
- **Inputs:** validate deep links and intents, do not trust data from WebViews, restrict WebView JavaScript bridges.
- **Dependencies:** audit packages, lock versions, enable dependency scanning, and review native modules carefully.
- **Logging:** never log tokens or personal data.

Server-side authorisation is the real control; client checks only improve user experience.

## OTA updates and their limitations

Over-the-air updates (EAS Update, CodePush-style services) replace the **JavaScript bundle and assets** without a store release.

What it is good for: fixing JavaScript bugs quickly, copy and configuration changes, and staged rollouts with rollback.

Limits:

- **No native changes:** new native modules, SDK upgrades, permissions, entitlements and `Info.plist` or manifest changes need a new binary.
- **Runtime compatibility:** an update must match the native runtime it targets (Expo uses a **runtime version**). Shipping an update that calls a native API missing in older binaries causes crashes, so gate by runtime version.
- **Store policy:** Apple and Google allow updating interpreted code that does not change the app's primary purpose or bypass review; check the current guidelines, since the rules are enforced by the stores.
- **Rollback and safety:** keep an embedded fallback bundle, use rollout percentages, monitor release health, and be ready to republish the previous update.
- **Auditability:** regulated industries may require approvals; treat OTA as a release with the same test and sign-off.

## Release management

- **Versioning:** a user-facing semantic version plus an ever-increasing build number from CI.
- **Branching:** trunk-based development with short-lived branches, feature flags for incomplete work, and release branches or tags for hotfixes.
- **Pipeline:** protected main, required checks, automated builds, internal distribution (TestFlight, Play internal track, Firebase App Distribution), then staged rollout.
- **Rollout:** start at a small percentage, watch crash-free rate and key funnels, then expand; Google Play supports staged rollouts and halting, App Store supports phased release for automatic updates.
- **Compatibility:** support at least the last few versions on the backend, with a minimum-version mechanism that prompts or blocks very old clients.
- **Changelog and communication:** release notes, a release checklist, and a clear owner for each release.

## Store deployment

- **Apple App Store:** Apple Developer Program membership, App Store Connect record, signing certificates and provisioning profiles (or automatic signing with fastlane match or EAS credentials), privacy nutrition labels, privacy manifest and required-reason API declarations, TestFlight for beta, then review. Plan for review time and rejection reasons (permissions strings, login with demo account, privacy).
- **Google Play:** a Play Console app, Android App Bundle (`.aab`) uploads, Play App Signing, a data safety form, target API level requirements that are raised periodically, and testing tracks (internal, closed, open, production). New personal developer accounts have additional testing requirements, so check current policy.
- **Both:** store listing assets and localisation, age rating, a privacy policy URL, support contact, and a release checklist. Verify requirements in current store documentation before each major release, because they change often.

## Production incident debugging

A routine for when production breaks:

1. **Detect and declare:** an alert or report; name an incident lead and a channel.
2. **Assess impact:** which versions, platforms, devices, regions and percentage of users; is it the app, the backend or a third party?
3. **Mitigate first:** roll back or disable the **feature flag**, halt the staged rollout, publish a corrective OTA update if the cause is JavaScript, or make a server-side change that older clients tolerate.
4. **Diagnose:** release health and crash groups, breadcrumbs and traces, a diff of what changed (build, flag, config, backend deploy), and reproduction on the affected OS and device.
5. **Fix and verify:** add a failing test, ship a hotfix binary if native, ramp slowly and watch metrics.
6. **Communicate:** status updates to stakeholders and support, and user messaging if needed.
7. **Post-incident review:** a blameless write-up with timeline, root cause, detection gap and follow-up actions (tests, alerts, safer rollout).

```text
Monitoring : crash-free rate drops after release 4.12  -> on-call engineer
On-call    : disable the new checkout flag (mitigate)  -> feature flags
On-call    : confirm errors fall                       -> monitoring
On-call    : halt rollout, prepare hotfix              -> stores / OTA
On-call    : root cause, regression test, post-incident review
```

## Summary

Enterprise React Native work is about boundaries and operations: a shell with feature modules and clear ownership, a monorepo with caching, a tokenised design system, and thin wrappers around native SDKs and custom modules. In production you need symbolicated crash reporting, tracing and release health with alerts, defence in depth for security, careful use of OTA updates within runtime and store limits, staged releases with feature-flag kill switches, and a rehearsed incident routine that mitigates first and learns afterwards.

## Knowledge check

### Why can an OTA update not add a new native module?
- OTA updates are blocked by the store
- Native modules are written in JavaScript
- [x] OTA replaces only the JavaScript bundle and assets, and the native binary on the device is unchanged
- Hermes cannot load new code
Why: New native code needs a new store binary. OTA updates must also match the installed native runtime version.

### What is the first priority during a production incident?
- Writing the post-incident review
- Finding who caused it
- [x] Mitigating the impact, for example by disabling a feature flag or halting the rollout
- Refactoring the affected module
Why: Mitigate quickly to protect users, then diagnose and fix with less pressure.

### Why are source maps, mapping files and dSYMs uploaded for each release?
- To reduce app size
- To satisfy the store
- [x] So crash reports from minified or compiled code can be symbolicated into readable stack traces
- To enable OTA updates
Why: Without them, stacks show bytecode offsets, obfuscated names or raw addresses.

### Where should an authentication token be stored on a device?
- AsyncStorage
- In the JavaScript bundle
- [x] Keychain or Keystore through a secure storage library
- A hidden text field
Why: Keychain and Keystore are hardware-backed, OS-protected stores. AsyncStorage is unencrypted.

### What is the benefit of a monorepo task runner such as Turborepo or Nx?
- It removes the need for tests
- It publishes every package automatically
- [x] It runs only affected tasks and caches results, which speeds up CI
- It merges all packages into one bundle
Why: A task graph with caching avoids rebuilding and retesting unchanged packages.

## Exercises

### Gate an OTA update by runtime {medium}
Your app uses EAS Update. Version 4.2 binaries include a new native module; 4.1 binaries do not. An update calls the new module. Explain how to prevent crashes on 4.1.
Expected: A rule using runtime versions.
Hint: Different native code means a different runtime version.
Solution:
```json
{
  "expo": {
    "runtimeVersion": { "policy": "appVersion" },
    "updates": { "url": "https://u.expo.dev/<project-id>" }
  }
}
```
Explain: With the `appVersion` policy (or a fingerprint policy) the runtime version changes whenever the native side changes. An update published for runtime 4.2 is only delivered to 4.2 binaries, so 4.1 devices keep their compatible bundle. Verify the option names in the current EAS Update documentation. Reference configuration, not executed here.

### Write a minimum-version check {medium}
Write a function that decides whether the app must force an upgrade, given the installed version, a server-provided minimum version and a recommended version.
Input: installed "4.1.3", min "4.2.0", recommended "4.3.0"
Expected: `"required"`
Hint: Compare version segments numerically, not as strings.
Solution:
```ts
const parse = (v: string) => v.split(".").map(n => parseInt(n, 10) || 0);

export function compareVersions(a: string, b: string): number {
  const x = parse(a), y = parse(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d !== 0) return d < 0 ? -1 : 1;
  }
  return 0;
}

export function upgradeStatus(installed: string, min: string, recommended: string): "required" | "recommended" | "none" {
  if (compareVersions(installed, min) < 0) return "required";
  if (compareVersions(installed, recommended) < 0) return "recommended";
  return "none";
}
```
Explain: String comparison would put "4.10.0" before "4.9.0"; numeric segments avoid that. The thresholds come from remote config so a broken release can be retired without shipping code. Reference code, not executed here.

### Triage a crash spike {hard}
Release 5.0 was rolled out to 20 percent. Crash-free users dropped from 99.7 to 98.1 percent, almost all from one native stack on Android 14 devices. Describe your decisions in order.
Expected: A step-by-step plan.
Hint: Mitigate, confirm scope, diagnose, fix, verify.
Solution:
```text
1. Halt the staged rollout at 20 percent; do not increase it.
2. If a feature flag guards the new code path, disable it remotely and watch the crash rate fall.
3. Confirm scope: Android 14 only? which device makers? which build? Compare with 4.9 on the same devices to exclude an OS-wide issue.
4. Check symbolication (mapping file uploaded?) and read the stack, breadcrumbs and the diff between 4.9 and 5.0 native dependencies.
5. Reproduce on an Android 14 device or emulator, write a regression test or an instrumented test.
6. Ship 5.0.1, release to 5 percent, monitor, ramp.
7. Write a blameless review: why was Android 14 not in the pre-release device matrix, and add it plus an automatic rollout halt on crash-rate regression.
```
Explain: The order protects users first, then narrows the cause using release health data, and finally improves the process so the failure class is caught earlier. Reference answer, not executed here.

## Interview

### How do you ship a fix quickly for a React Native app in production? {beginner}
Short: If the bug is JavaScript, publish an OTA update to compatible runtimes; otherwise release a new binary with a staged rollout.
Detail: First mitigate with a feature flag if possible. For a JavaScript-only fix, publish an update with EAS Update targeted at the right runtime version, roll out gradually and watch release health. If native code is involved, build a new binary, submit to the stores (expedited review can be requested for critical issues) and use staged rollouts.
Mistake: Pushing an OTA update that depends on native code not present on older binaries.
Follow-up: What is a runtime version? | How do you roll back an OTA update?

### How do you secure a React Native app that handles payments? {intermediate}
Short: Assume the client is hostile: no secrets in the app, strong backend authorisation, secure storage, transport security and attestation, plus monitoring.
Detail: Keep tokens in Keychain or Keystore with short lifetimes and rotation, perform sensitive checks on the server, use PKCE-based OAuth, enable certificate pinning only with a rotation plan, add App Attest and Play Integrity signals, protect screens, validate deep links, avoid logging personal data, audit dependencies and use payment SDKs from the provider rather than handling card data yourself. Test against OWASP MASVS.
Mistake: Relying on obfuscation or root detection as the main control.
Follow-up: What are the risks of certificate pinning? | How do you store a refresh token?

### How would you design the delivery pipeline for 30 engineers on one React Native app? {advanced}
Short: Trunk-based monorepo, affected-only CI with caching, feature flags, automated builds to internal tracks, staged rollouts with automated health gates.
Detail: Protected main with required checks (types, lint, unit and component tests, affected E2E), per-package code ownership, remote caches for builds, nightly full E2E on a device matrix, automatic internal builds on merge, a weekly release train with a release captain, staged rollout with crash and funnel gates that halt automatically, OTA for JavaScript hotfixes within policy, and dashboards for build time, flake rate and crash-free rate. Review the pipeline as a product: measure and improve developer wait time.
Mistake: Long-lived release branches with manual cherry-picks and no flags.
Follow-up: How do you keep E2E tests stable at that scale? | How do you handle a native dependency upgrade across teams?
