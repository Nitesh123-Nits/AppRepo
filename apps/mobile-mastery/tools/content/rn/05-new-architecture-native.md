---
id: rn-m05
module: rn-m05
title: New Architecture and Native Code
blurb: How React Native works today: Fabric, TurboModules, JSI and codegen, bridgeless mode, Hermes, the threads and how they talk, writing native modules in Kotlin and Swift, and managing memory.
mins: 60
objectives: Describe the New Architecture components and how a render reaches the screen | Write a typed native module with a TypeScript spec, Kotlin and Swift implementations | Explain the JavaScript, UI and native threads and how work moves between them | Find and avoid memory problems across JavaScript and native memory
prereqs: rn-m04
links: About the New Architecture | https://reactnative.dev/architecture/landing-page ;; Turbo Native Modules | https://reactnative.dev/docs/turbo-native-modules-introduction ;; Fabric Native Components | https://reactnative.dev/docs/fabric-native-components-introduction ;; Expo Modules API | https://docs.expo.dev/modules/overview/
---
## React Native New Architecture

The **New Architecture** replaced the original asynchronous bridge with a design in which JavaScript and native code share memory and call each other directly. Its parts: **JSI** (the interface), **Fabric** (the renderer), **TurboModules** (native modules), **Codegen** (type-safe glue) and **bridgeless mode** (no bridge at all).

Status: React Native 0.76 made it the default for new projects, 0.82 made it the **only** architecture (setting `newArchEnabled=false` is ignored), and 0.83 and 0.84 continue to remove legacy code, with an interop layer so many older libraries still work. If you maintain an old app, migrate to 0.81 or Expo SDK 54 first, enable the New Architecture there, then upgrade.

> [!NOTE] Why it matters: the old bridge serialised every call to JSON and sent it asynchronously, so layout and gestures could lag and start-up loaded every native module eagerly. The new design removes both costs.

## Fabric Renderer

Fabric is the rendering system. A React update flows through these steps:

1. **Render:** React runs your components and produces a tree of React elements (JavaScript thread).
2. **Commit:** Fabric builds an immutable **shadow tree** in C++ and runs **Yoga** layout. The tree is shared by all platforms.
3. **Mount:** the differences are applied to **native views** on the UI thread.

```
JS thread:   render -> commit (C++ shadow tree, layout)
UI thread:   mount (create, update, remove native views)
```

Advantages: layout can run synchronously on any thread (so `useLayoutEffect` measurements are correct on the first frame), updates can have priorities and work with React's concurrent features (transitions, Suspense), and the same C++ core is used on iOS and Android. **Native components** for Fabric are written against a codegen'd spec as well.

## TurboModules

A TurboModule is a native module that is **lazy** (loaded on first use, not at start-up), **typed** (generated from a spec) and **directly callable** through JSI (synchronous or asynchronous), without JSON serialisation.

Use cases: device APIs, storage, crypto, any native SDK. Since modules load on demand, app start-up no longer pays for every module you have installed.

## JavaScript Interface (JSI)

JSI is a lightweight C++ API implemented by the JavaScript engine (Hermes). It lets native code expose **host objects** and **host functions** to JavaScript, and lets native code call JavaScript functions, all on the same thread without copying through JSON.

```ts
// JavaScript calls a native function as if it were local, synchronously
const hash = NativeCrypto.sha256Sync("hello");
```

Consequences: calls are fast, values can be shared by reference (for example `ArrayBuffer`s without copying), and engines are replaceable. The cost is that you can now block the JavaScript thread with a slow synchronous native call, so make slow work asynchronous.

## Code generation

**Codegen** reads a TypeScript (or Flow) **spec** and generates the native interfaces and C++ glue, so the JavaScript and native sides cannot drift apart silently.

```ts
// specs/NativeBattery.ts
import type { TurboModule } from "react-native";
import { TurboModuleRegistry } from "react-native";

export interface Spec extends TurboModule {
  getLevel(): Promise<number>;
  isCharging(): boolean;                      // synchronous
  addListener(eventName: string): void;       // required for event emitters
  removeListeners(count: number): void;
}
export default TurboModuleRegistry.getEnforcing<Spec>("NativeBattery");
```

At build time codegen produces an abstract Kotlin class (`NativeBatterySpec`), an Objective-C++ protocol, and C++ bindings. Configure the spec location and generated names in `package.json` under `codegenConfig`. Types allowed in a spec are restricted (primitives, strings, arrays, objects with known fields, `Promise`, callbacks), which is what keeps the generated code safe.

## Native modules

A **native module** exposes platform code to JavaScript. In 2026 you have two practical choices:

- **Expo Modules API:** write a module in Kotlin and Swift with a small declarative DSL; it works in Expo and bare apps and generates the glue for you. Best default for most teams.
- **TurboModule (codegen) approach:** the React Native core way, more boilerplate and an Objective-C++ layer on iOS. Best when you maintain a library for the whole ecosystem.

```ts
// Expo Modules API (Swift side) shown in a later section; the JavaScript consumer is simply:
import BatteryModule from "./modules/battery";
const level = await BatteryModule.getLevel();
```

Whichever you choose, keep the native API **small and coarse** (a few high-level operations, not the whole SDK), convert platform types to plain data, map native errors to JavaScript errors with codes, and keep business logic in TypeScript.

## Native Android integration with Kotlin

A TurboModule in Kotlin extends the generated spec class:

```kotlin
class BatteryModule(private val reactContext: ReactApplicationContext) : NativeBatterySpec(reactContext) {
    override fun getName() = NAME

    override fun getLevel(promise: Promise) {
        try {
            val bm = reactContext.getSystemService(Context.BATTERY_SERVICE) as BatteryManager
            val level = bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)
            if (level < 0) promise.reject("E_UNAVAILABLE", "Battery level not available") else promise.resolve(level.toDouble())
        } catch (e: Exception) {
            promise.reject("E_BATTERY", e)
        }
    }

    override fun isCharging(): Boolean = /* synchronous: keep this very fast */ false

    companion object { const val NAME = "NativeBattery" }
}
```

Register it in a `BaseReactPackage` (or the Expo module definition), and expose events through `DeviceEventManagerModule.RCTDeviceEventEmitter`. Rules: a `Promise` must be settled exactly once, slow work must not run on the calling thread (use a coroutine or executor), get Activity only when needed through `reactContext.currentActivity`, and handle Activity lifecycle (results via `ActivityEventListener`).

## Native iOS integration with Swift

TurboModules on iOS are built on Objective-C++ glue. A common pattern is a thin Objective-C++ file that implements the generated protocol and delegates to Swift, or using the Expo Modules API, which is pure Swift:

```swift
import ExpoModulesCore
import UIKit

public class BatteryModule: Module {
  public func definition() -> ModuleDefinition {
    Name("Battery")

    AsyncFunction("getLevel") { () -> Int in
      UIDevice.current.isBatteryMonitoringEnabled = true
      let level = UIDevice.current.batteryLevel
      if level < 0 { throw BatteryUnavailable() }
      return Int(level * 100)
    }

    Events("onChargingChange")
  }
}

final class BatteryUnavailable: Exception {
  override var reason: String { "Battery level is unavailable" }
}
```

On iOS remember: UIKit calls must happen on the main thread (`DispatchQueue.main` or `@MainActor`), usage description keys go in `Info.plist`, dependencies come through CocoaPods or Swift Package Manager, and native errors should be mapped to codes. Test on a real device, because simulators lack sensors, camera and push.

## Bridgeless architecture

In **bridgeless mode** the old `Bridge` and `BatchedBridge` objects do not exist. A single runtime object (`ReactHost` on Android, `RCTHost` on iOS) owns the JavaScript runtime and the native module registry, JavaScript talks to native through JSI, and calls such as `NativeModules.Foo` are replaced by `TurboModuleRegistry`. Because there is no queue between worlds, there is no global "batch" delay, and start-up no longer creates all modules eagerly.

Practical impact: libraries must be TurboModule and Fabric compatible (or work through the interop layer), code that reached into `NativeModules` or bridge internals breaks, and the legacy `UIManager` commands give way to the Fabric APIs.

## Hermes engine

**Hermes** is a JavaScript engine built for mobile. Its main idea is **ahead-of-time bytecode compilation**: the build compiles your JavaScript bundle to Hermes bytecode, so the app does not parse and compile source at start-up, which improves launch time and memory. It has a generational, concurrent garbage collector and supports most modern JavaScript. In recent React Native releases the engine is **Hermes V1** by default (0.84), with opt-out options documented in the release notes.

Notes: Hermes is not V8, so features like `eval`-heavy code and some `Intl` APIs behave differently; check the Hermes documentation for supported features. Source maps are needed to symbolicate production errors, since the bytecode loses source structure.

## JavaScript thread

The **JavaScript thread** runs the Hermes engine: your components, hooks, event handlers, business logic, and the React render phase. One thread, one event loop. If it is busy (a long loop, a huge `JSON.parse`, a render of thousands of nodes), taps and state updates wait even though native scrolling may continue. Keep it free: paginate and virtualise lists, memoise expensive work, and move heavy computation off it.

## UI thread

The **UI thread** (the platform's main thread) draws native views, handles touch events, and runs animations on the native side. It must never block for long: more than about 16 ms per frame (8 ms at 120 Hz) causes dropped frames. Fabric's **mount** phase runs here. Anything that touches views must run on this thread, which is why native modules dispatch UI work to it explicitly.

## Native thread

Besides the UI thread, there are **native background threads**: thread pools used by native modules for I/O, database access, networking, image decoding and similar work. Long-running native work belongs here (or in coroutines and `DispatchQueue`s), never on the UI thread and never as a blocking synchronous call from JavaScript. React Native also uses a background thread for the shadow tree and layout commit work in Fabric.

## Thread communication

Work crosses threads in a few ways:

- **JavaScript to native (TurboModules):** a synchronous call runs on the JavaScript thread and blocks it; an asynchronous call returns a `Promise` and the native work runs elsewhere, resolving back onto the JavaScript thread.
- **Native to JavaScript:** events (`RCTDeviceEventEmitter`), promise resolutions and callbacks are scheduled onto the JavaScript thread.
- **Rendering:** commits from the JavaScript thread are mounted on the UI thread.
- **Worklets (Reanimated):** gesture and animation code runs on the UI thread; `runOnJS` posts back to the JavaScript thread and `runOnUI` posts the other way.

```ts
function onPanEnd() {
  "worklet";                           // runs on the UI thread
  runOnJS(setDismissed)(true);         // schedules a normal JS call on the JavaScript thread
}
```

Rules: do not share mutable data between threads without synchronisation, keep payloads small, prefer asynchronous calls, and batch events instead of emitting one per sensor sample.

## Memory management

An app uses three kinds of memory: the **Hermes heap** (JavaScript objects), **native memory** (views, bitmaps, module objects, Kotlin and Swift heaps), and **GPU memory**. Hermes collects garbage automatically, native languages use their own mechanisms (Android's garbage collector, iOS ARC), and neither can free memory that is still referenced from the other side.

Common leaks:

- Listeners, timers and subscriptions not removed in effect cleanups.
- Closures and module-level caches that grow forever.
- Native module event emitters with no matching `removeListeners`.
- Large images decoded at full size, or lists that keep every item mounted.
- Strong references between native and JavaScript objects (for example retained callbacks).

```ts
useEffect(() => {
  const sub = Battery.addListener("onChargingChange", setCharging);
  return () => sub.remove();        // without this, the JS closure and the native observer stay alive
}, []);
```

Tools: Hermes heap snapshots and allocation timelines in the React Native DevTools, Android Studio Memory Profiler, and Xcode Instruments (Allocations and Leaks). Respond to memory warnings by clearing caches, and compare a snapshot before and after opening and closing a screen repeatedly to find growth.

## Summary

The New Architecture connects JavaScript and native code through JSI, renders with Fabric (render, commit, mount), loads TurboModules lazily using types generated by codegen, and runs without the old bridge. Hermes compiles JavaScript to bytecode ahead of time. Three kinds of threads matter: the JavaScript thread for logic and render, the UI thread for views and gestures, and native background threads for I/O. Keep calls asynchronous, keep native APIs small, and release listeners and large objects to avoid leaks across the JavaScript and native heaps.

## Knowledge check

### What is the role of JSI in the New Architecture?
- It is a JavaScript bundler
- It serialises calls to JSON for the bridge
- [x] A C++ interface that lets JavaScript and native code call each other directly without serialisation
- It replaces TypeScript
Why: JSI exposes host objects and functions to the JavaScript engine, removing the asynchronous JSON bridge.

### Which phase of a Fabric update runs on the UI thread?
- Render
- Yoga layout in the shadow tree
- [x] Mount, which creates and updates native views
- Bundling
Why: Render runs on the JavaScript thread and commit builds the shadow tree; mount applies the differences to native views.

### Why can a long synchronous TurboModule method be a problem?
- TurboModules cannot be synchronous
- It runs on the UI thread of another app
- [x] A synchronous call runs on the JavaScript thread and blocks it until it returns
- It is not allowed on Android
Why: Synchronous calls via JSI are fast for tiny work but block the JavaScript thread, so slow work should return a Promise.

### What does codegen provide?
- A faster JavaScript engine
- Automatic image compression
- [x] Native interfaces and C++ glue generated from a typed spec, so both sides stay in sync
- Hot reload for native code
Why: The TypeScript spec is the single source of truth for the module's API.

### What does `runOnJS` do inside a Reanimated worklet?
- Runs the function on the UI thread
- Compiles JavaScript to bytecode
- [x] Schedules a normal JavaScript function on the JavaScript thread
- Cancels the animation
Why: Worklets run on the UI thread, so calling ordinary JavaScript (such as a state setter) must be posted to the JavaScript thread.

## Exercises

### Write a module spec {easy}
Write the codegen TypeScript spec for a module `NativeClipboardLite` with an async `getString(): Promise<string>`, an async `setString(value: string): Promise<void>` and a synchronous `hasString(): boolean`.
Expected: A `Spec` interface and a default export from `TurboModuleRegistry`.
Hint: Extend `TurboModule`.
Solution:
```ts
import type { TurboModule } from "react-native";
import { TurboModuleRegistry } from "react-native";

export interface Spec extends TurboModule {
  getString(): Promise<string>;
  setString(value: string): Promise<void>;
  hasString(): boolean;
}

export default TurboModuleRegistry.getEnforcing<Spec>("NativeClipboardLite");
```
Explain: Codegen reads the interface to generate the native contract. Asynchronous operations return a `Promise`, while the single synchronous method must be trivial because it blocks the JavaScript thread. `getEnforcing` throws if the native module is missing, which fails loudly during development. Reference code, not executed here.

### Move heavy work off the JavaScript thread {medium}
A screen parses a 3 MB JSON string in an event handler and the UI freezes. Describe two fixes and write the asynchronous native-module-style API that would parse it off-thread.
Expected: A fix list and an API returning a Promise.
Hint: Avoid synchronous calls; consider pagination or streaming.
Solution:
```ts
// Fix 1: reduce the work: ask the server for pages (limit/cursor) or a compact format.
// Fix 2: do the parsing natively on a background thread and return only what the UI needs.
export interface Spec extends TurboModule {
  parseSummary(json: string): Promise<{ count: number; first: string }>;   // async: native thread does the work
}

async function onImport(raw: string) {
  setLoading(true);
  try {
    const summary = await NativeParser.parseSummary(raw);   // JS thread stays responsive
    setSummary(summary);
  } finally {
    setLoading(false);
  }
}
```
Explain: The JavaScript thread runs the handler and the parse, so touches wait. Reducing the payload attacks the cause; moving work to a native background thread and returning a small result prevents blocking. Passing a very large string across the boundary also has a cost, so avoiding the large payload is best. Reference code, not executed here.

### Fix the leak {medium}
Find the leak: a component subscribes to a native event emitter and a timer in an effect without cleanup. Rewrite it.
Input: an effect that calls `Battery.addListener(...)` and `setInterval(...)`
Expected: An effect that removes both on unmount.
Hint: Return a cleanup function.
Solution:
```ts
useEffect(() => {
  const sub = Battery.addListener("onChargingChange", setCharging);
  const timer = setInterval(() => setTick(t => t + 1), 1000);
  return () => {
    sub.remove();
    clearInterval(timer);
  };
}, []);
```
Explain: Without cleanup the native emitter keeps a reference to the JavaScript callback, which keeps the component's closure alive, and the interval continues to run and call `setState` on an unmounted component. Cleanup releases both. Reference code, not executed here.

## Interview

### What problem did the New Architecture solve? {beginner}
Short: It removed the asynchronous JSON bridge, which caused serialisation cost, delayed layout and eager loading of all native modules.
Detail: With JSI, JavaScript calls native functions directly, Fabric renders with a shared C++ shadow tree and can lay out synchronously, TurboModules load lazily, and codegen provides type-safe interfaces. The result is faster start-up, more responsive interaction and better support for concurrent React features. It is the only architecture in current releases.
Mistake: Saying Fabric is only a faster bridge. It changes how rendering and layout are done.
Follow-up: What is the interop layer? | How does Fabric support concurrent rendering?

### Explain the threads in a React Native app and how work moves between them. {intermediate}
Short: JavaScript thread for logic and render, UI thread for native views and gestures, background threads for native work; messages cross via JSI, event emitters and worklet helpers.
Detail: React renders on the JavaScript thread, Fabric commits a shadow tree, and the mount step updates views on the UI thread. TurboModule calls are synchronous on the JavaScript thread or asynchronous via Promises resolved back on it. Reanimated runs gesture and animation code on the UI thread, with `runOnJS` going back. Blocking any thread has symptoms: a busy JavaScript thread freezes interactions and logic, a busy UI thread drops frames.
Mistake: Doing network or file work synchronously in a native module method.
Follow-up: What is a worklet? | How would you diagnose a UI-thread stall?

### How would you integrate a vendor's native SDK into a React Native app? {advanced}
Short: Wrap the SDK in a small native module with a typed spec, expose coarse async operations, and keep logic in TypeScript.
Detail: Add the SDK through Gradle and CocoaPods or Swift Package Manager, write Kotlin and Swift wrappers (Expo Modules API or a TurboModule with codegen), convert types to plain data, map errors to codes, and handle Activity or view-controller lifecycles and permissions. Run work on background threads, emit progress as events, and unsubscribe correctly. Hide it behind a TypeScript interface so the app can fake it in tests, pin the SDK version and test on real devices and both architectures' build configurations.
Mistake: Exposing the entire SDK surface, which makes upgrades and testing painful.
Follow-up: How do you test the native layer? | How do you handle SDK UI that needs an Activity result?
