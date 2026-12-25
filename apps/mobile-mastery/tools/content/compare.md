# Flutter vs React Native vs native iOS

Three different answers to the same question: how do you build a good mobile app without writing everything twice? **Flutter** ships its own renderer and draws every pixel. **React Native** drives the platform's own native views from JavaScript or TypeScript. **Native iOS** (Swift with SwiftUI or UIKit) uses Apple's frameworks directly and targets one platform only. None is "best": each moves cost and risk to a different place. This page compares them on the concepts you code with, then on twelve engineering areas, and ends with when to choose each.

Versions move quickly. Statements here describe the architecture of current releases; check the official documentation for the exact version you adopt.

## Core concepts side by side

| Concept | Flutter | React Native | Native iOS (Swift) |
|---|---|---|---|
| Language | Dart | JavaScript or TypeScript | Swift |
| UI model | Widget tree, declarative, own renderer | React components mapped to native views | SwiftUI (declarative) or UIKit (imperative) |
| State | `setState`, Provider, Riverpod, Bloc | `useState`, Context, Redux, Zustand | `@State`, `@Observable`, `@StateObject`, Combine |
| Networking | `http`, Dio | `fetch`, Axios | `URLSession` |
| Local database | SQLite via Drift, Hive, Isar | SQLite, MMKV, WatermelonDB, Realm | SwiftData, Core Data, SQLite |
| Async | `Future`, `Stream`, `async`/`await`, isolates | Promises, `async`/`await` | `async`/`await`, actors, structured concurrency |
| Testing | `flutter_test`, `integration_test` | Jest, React Native Testing Library, Detox | XCTest, Swift Testing, XCUITest |
| Dependency injection | Constructor injection, Provider, Riverpod, get_it | Context, constructor injection, libraries | Constructor injection, SwiftUI environment |
| Platforms | Android, iOS, web, desktop | Android, iOS (others through community and partner projects) | Apple platforms |

## Architecture

**Flutter** has three layers: a Dart framework, a C++ engine and a platform embedder. The engine owns rendering, text layout and the Dart runtime, so your UI does not depend on native widgets. The widget, element and render object trees describe and update the UI.

**React Native** runs your JavaScript on the Hermes engine and talks to native code. The **New Architecture** replaces the old asynchronous JSON bridge with **JSI** (a direct, synchronous C++ interface between JavaScript and native), **Fabric** (the renderer) and **TurboModules** (lazily loaded native modules). It has been the default in recent React Native versions.

**Native iOS** has no cross-platform layer: your Swift code calls UIKit, SwiftUI and system frameworks directly, and the OS owns the view system.

## Rendering

- **Flutter** renders every frame itself with **Impeller** (Skia is the older and fallback renderer), so widgets look identical across devices and animation is under your control. The cost is that platform look and behaviour must be reproduced by the framework, and accessibility is bridged through a semantics tree.
- **React Native** produces **real native views** (`UIView`, Android `View`), so controls look and behave like the platform's own, and new OS styling often arrives without app changes. Complex custom drawing needs extra libraries such as Skia-based ones.
- **Native iOS** renders with Core Animation and Metal-backed system views. SwiftUI and UIKit give the best access to new OS visuals the day they ship.

## Memory

- **Flutter** has a generational garbage collector per isolate, plus native memory for images and textures. Leaks are references that stay alive, such as undisposed controllers and subscriptions.
- **React Native** has the Hermes garbage-collected heap plus native view memory; leaks come from listeners, closures and retained native references on both sides.
- **Native iOS** uses **ARC** (automatic reference counting): memory is freed deterministically when the count reaches zero, which makes **retain cycles** (two objects holding each other strongly, often through closures) the main leak source. Use `weak` and `unowned` references to break them.

## Threading and concurrency

- **Flutter:** Dart code in an isolate is single-threaded with an event loop. Parallelism uses **isolates**, which share no memory and exchange messages. The engine itself uses separate platform, UI, raster and IO threads.
- **React Native:** JavaScript runs on one thread; native modules and the UI use their own threads. Heavy JavaScript work blocks interaction unless moved to native code, worklets or a background mechanism. With JSI, synchronous native calls are possible but must be used carefully.
- **Native iOS:** Swift **structured concurrency** (`async`/`await`, `Task`, task groups, **actors** and `@MainActor`) with compile-time checking of data races in newer language modes, alongside Grand Central Dispatch. This gives true shared-memory threading with strong safety tools.

## Performance

All three can reach 60 and 120 frames per second for typical apps; the differences appear in edge cases.

- **Flutter** compiles to native code ahead of time and uses a fixed renderer, so performance is consistent across devices. Risks: large app size, heavy work on the UI isolate, and shader-related first-run costs in older Skia paths.
- **React Native** is fast for ordinary UI because views are native, and the New Architecture reduces bridge overhead. Risks: JavaScript-thread stalls, large lists without virtualisation, and crossing the JavaScript and native boundary too often.
- **Native iOS** has the least overhead and the best access to hardware, with predictable memory use and the best startup time. It is the reference for anything demanding: camera pipelines, complex graphics and audio.

Always measure on real mid-range devices in release or profile builds.

## Native integration

- **Flutter:** platform channels (`MethodChannel`, `EventChannel`), Pigeon for typed code, FFI for C libraries, and plugins on pub.dev. Native UI can be hosted through platform views, with some cost.
- **React Native:** native modules and components, JSI and TurboModules, and a large ecosystem; Expo adds a managed layer with a library of modules and config plugins.
- **Native iOS:** direct and immediate access to every API, including new frameworks on release day, extensions, widgets, Live Activities and App Intents. Cross-platform frameworks usually need a native module for such features.

## Build and deploy

- **Flutter:** `flutter build apk|appbundle|ipa`, flavors, Fastlane, Codemagic or any CI. iOS builds need macOS.
- **React Native:** Gradle and Xcode builds under the hood, Metro for JavaScript bundling, and **Expo Application Services (EAS)** for managed builds, submission and over-the-air updates of JavaScript.
- **Native iOS:** Xcode, Swift Package Manager, Xcode Cloud, Fastlane, TestFlight and the App Store; Apple-only tooling.

Over-the-air updates deserve a note: React Native can update its JavaScript bundle without a store release (within store policy), which shortens the fix cycle. Flutter has no equivalent official mechanism for compiled Dart, and native iOS needs a store release for code changes.

## Debugging

- **Flutter:** hot reload and hot restart, DevTools (inspector, CPU, memory, network, performance), `debugPrint` and breakpoints in the IDE.
- **React Native:** Fast Refresh, React DevTools, the Hermes debugger and Flipper-style tooling in the newer React Native DevTools, and native debuggers when the problem is on the platform side.
- **Native iOS:** Xcode debugger, view hierarchy debugger, Instruments (Time Profiler, Allocations, Leaks, Energy), and SwiftUI previews.

Cross-platform apps add a layer: some bugs live in the framework or a plugin, and you must read native logs (Logcat, the Xcode console) as well.

## Testing

- **Flutter:** unit, widget and integration tests built into the SDK, and golden tests for visuals. Widget tests run fast without a device.
- **React Native:** Jest for logic, React Native Testing Library for components, and end-to-end tools such as Detox or Maestro. Native modules need their own platform tests.
- **Native iOS:** XCTest and the newer Swift Testing for unit tests, XCUITest for UI, snapshot libraries, and Instruments for performance tests.

In every case keep business logic in plain code that is tested without the UI, and keep UI tests few and stable.

## Security

The same baseline applies everywhere: secure storage (Keychain and Keystore), TLS with careful pinning decisions, no embedded secrets, server-side authorisation and input validation.

- **Flutter:** Dart compiles to native code and can be obfuscated, which raises the effort to reverse engineer but does not hide secrets.
- **React Native:** the JavaScript bundle (or Hermes bytecode) ships with the app and is easier to inspect, so never put secrets in it; minification and bytecode help only a little.
- **Native iOS:** Keychain, Secure Enclave, App Attest, data protection classes and the system's sandbox are first-class, and Apple's platform security model is the strictest of the three environments.

## Scalability

Scaling means a growing codebase and team more than traffic. All three support modular architectures: Dart packages and pub workspaces, JavaScript monorepos with workspaces, and Swift packages with Xcode workspaces. React Native benefits from the web's tooling and a large pool of JavaScript developers; Flutter benefits from a single language, strong static typing and consistent UI across platforms; native iOS scales with the best tools and platform guidance, but needs a separate Android team and a separate codebase for Android.

## Maintainability

- **Flutter:** one codebase and one design system, consistent rendering, null-safe typed Dart. Risks: dependency on the Flutter team's roadmap, plugin maintenance and framework migrations (for example the move of Material and Cupertino into separate packages).
- **React Native:** one codebase for logic and most UI with a mature JavaScript ecosystem. Risks: dependency churn, native module upgrades across React Native versions, and differences between platforms.
- **Native iOS:** the most stable relationship with the platform, with Apple's annual SDK and Swift language updates to absorb. Two native apps double the feature work, tests and bug fixes.

## When to choose each

**Choose Flutter when**

- You want a custom, brand-driven UI that looks the same on Android, iOS and web or desktop.
- Your team can adopt Dart, and you value one codebase with strong typing and predictable performance.
- The app is UI-heavy (dashboards, forms, content) rather than depending on many platform-specific features.

**Choose React Native when**

- You already have React and TypeScript skills, or share logic with a web app.
- You want platform-native look and feel by default, and a large hiring pool and ecosystem.
- Over-the-air JavaScript updates and Expo's tooling are valuable to you.

**Choose native iOS (Swift) when**

- The app is iOS-only, or the iOS experience is the product.
- You need deep platform integration: widgets, Live Activities, App Intents, HealthKit, advanced camera, AR, or immediate support for new OS features.
- Performance, battery and the highest polish are the top priorities.

**Mixed strategies** also work: a cross-platform app with native modules for the demanding parts, a native iOS app and a Flutter or React Native Android app, or **add-to-app** to introduce a cross-platform module into an existing native app.

Decision checklist: team skills, time to market, UI uniqueness, platform feature depth, performance needs, hiring, long-term maintenance and the product's platform targets. Prototype the riskiest feature in your shortlisted options before committing.
