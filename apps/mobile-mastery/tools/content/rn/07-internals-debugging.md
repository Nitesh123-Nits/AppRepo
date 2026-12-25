---
id: rn-m07
module: rn-m07
title: React Native Internals and Debugging
blurb: How React Native works underneath: the render pipeline, JSI in depth, how the bridge evolved, Hermes internals, and how to debug native performance, memory leaks and thread contention.
mins: 55
objectives: Trace a React update through render, commit, layout and mount in the native pipeline | Explain JSI host objects and how the old bridge differed and why it was replaced | Describe Hermes bytecode, its garbage collector and the tools to inspect them | Investigate performance stalls, memory leaks and thread contention with the right profilers
prereqs: rn-m05, rn-m06
links: React Native architecture | https://reactnative.dev/architecture/overview ;; Render pipeline | https://reactnative.dev/architecture/render-pipeline ;; Hermes | https://reactnative.dev/docs/hermes ;; Debugging | https://reactnative.dev/docs/debugging
---
## React Native internals

The pieces, from the top:

```
Your React components (TypeScript)
   |  React reconciler (react-native renderer)
Hermes (runs JS)  <--JSI-->  C++ core: Fabric (shadow tree, Yoga), TurboModule runtime, scheduler
   |                              |
Native module code             Mounting layer -> platform views (UIView / android.view.View)
```

React itself knows nothing about mobile: it is a reconciler that diffs element trees and calls into a **host config**. React Native provides the host config that creates **shadow nodes** instead of DOM nodes. The C++ **core** owns the shadow tree, layout, event dispatch and the scheduler, and each platform supplies the **mounting layer** that applies changes to real views. Understanding who owns each tree (React elements in JavaScript, shadow nodes in C++, native views on the platform) is the key to reasoning about any rendering bug.

## Native rendering pipeline

The Fabric **render pipeline** has three phases:

1. **Render** (JavaScript thread, plus C++): React runs components and creates React elements; for each host element Fabric creates a **ShadowNode** in C++. Nodes are **immutable**: changes create new nodes that share unchanged children (structural sharing).
2. **Commit** (any thread): the new root is **layout**-calculated by Yoga (Flexbox), then the tree is "promoted" as the current one. Layout can run on the JavaScript thread or a background thread. Before mounting, Fabric computes a **diff** of the previous and next trees to produce a list of mutations (create, insert, update, delete, remove).
3. **Mount** (UI thread): the mutations are applied to the native views, and events from native views flow back to JavaScript.

Because trees are immutable and phases are separated, Fabric can prepare a new tree off the UI thread, keep an old one on screen while a transition renders, and measure synchronously: `useLayoutEffect` and `measure` see current layout in the same tick. Each phase is a place to look when something is slow: render (too many components), commit (very deep or huge trees, expensive layout), mount (too many views, big view hierarchies, view creation cost).

## JSI deep dive

JSI exposes a C++ interface (`jsi::Runtime`, `jsi::Value`, `jsi::Object`, `jsi::Function`) that any engine can implement. Native code can:

- create a **host function** (a C++ lambda callable from JavaScript);
- create a **host object** (a C++ object whose property reads and writes call C++ code);
- hold references to JavaScript values (with care for lifetime and threading);
- call JavaScript functions synchronously.

```cpp
auto add = jsi::Function::createFromHostFunction(
  rt, jsi::PropNameID::forAscii(rt, "add"), 2,
  [](jsi::Runtime& rt, const jsi::Value&, const jsi::Value* args, size_t) -> jsi::Value {
    return jsi::Value(args[0].asNumber() + args[1].asNumber());
  });
rt.global().setProperty(rt, "nativeAdd", add);   // JavaScript can now call nativeAdd(1, 2) directly
```

Important rules: a `jsi::Runtime` is **not thread-safe**, so JavaScript values must be touched only on the JavaScript thread (use the `CallInvoker` to schedule work back onto it); values held beyond a call need the right smart handles; and exceptions must be converted to `jsi::JSError`. Libraries such as MMKV, Reanimated and Vision Camera use JSI directly for speed (no serialisation, shared `ArrayBuffer`s).

## Native bridge evolution

How communication worked before and after:

| Era | Mechanism | Properties |
|---|---|---|
| Legacy bridge | JSON messages in batches over an asynchronous queue between a JavaScript thread and a native module thread | Always async, serialisation cost, all modules initialised at start-up, layout computed on a separate shadow thread, UI updates lagging |
| JSI introduction | Some libraries used JSI directly (Reanimated 2, MMKV) | Synchronous calls, shared memory, but each library implemented its own glue |
| New Architecture | JSI + Fabric + TurboModules + codegen | Typed, lazy modules, sync or async, concurrent rendering |
| Bridgeless | The bridge objects removed entirely | Single runtime host, no batching queue, interop layer for old libraries |

Releases: the New Architecture became default in 0.76, the only architecture in 0.82, with legacy code progressively removed in 0.83 and 0.84. Reading old blog posts and library issues requires knowing which era they describe: advice such as "avoid sending large data over the bridge" or "batched bridge calls" describes the legacy design.

## Hermes internals

Hermes is built around **start-up and memory**:

- **Bytecode precompilation:** `hermesc` compiles your bundle to `.hbc` bytecode at build time; at launch Hermes memory-maps the file and starts executing without parsing or compiling the source.
- **Interpreter first:** Hermes is primarily an interpreter with a compact bytecode (it does not ship a JIT in the standard configuration), trading peak throughput for start-up speed and lower memory. Hermes V1, the default since React Native 0.84, brings further compiler and runtime improvements.
- **Garbage collector:** a generational, **concurrent** collector (Hades): a small young generation collected frequently and a larger old generation collected mostly on a background thread, which keeps pauses short.
- **Debugging and profiling:** it implements the Chrome DevTools protocol for breakpoints, a sampling CPU profiler, heap snapshots and allocation timelines (available in React Native DevTools).
- **Source maps:** production errors reference bytecode offsets, so you must upload source maps (and the `.hbc` map) to your crash reporter to see real function names.

## Native performance debugging

When JavaScript profiles look fine but the app is slow, look native:

- **Android:** Android Studio Profiler (CPU, memory, energy), **Perfetto** and **systrace** for thread timelines and frame jank (look at `RenderThread`, `mqt_js`, main thread), **Layout Inspector**, GPU overdraw tools, and `adb shell dumpsys gfxinfo <package>` for frame statistics.
- **iOS:** **Instruments**: Time Profiler (CPU), Animation Hitches, Core Animation, Allocations, Energy Log, and the Xcode View Debugger.
- **Common native culprits:** deep view hierarchies and overdraw, shadows and blur on many views, big bitmaps decoded on the main thread, synchronous native module calls, expensive custom views, and layout thrashing from frequently changing sizes.

Procedure: capture a trace during the slow interaction, identify the thread that is over budget at the janky frames, expand the heaviest stack, and correlate it with the code (a JavaScript function appears under the JS thread, view creation under mount on the UI thread).

## Memory leak investigation

A leak in React Native can be JavaScript objects retained by closures, or native objects retained by listeners, or both sides holding each other.

1. **Reproduce in a loop:** navigate to a screen and back 20 times in a release-like build.
2. **JavaScript heap:** in React Native DevTools take a heap snapshot before and after and compare; look for growing counts of component instances, closures, arrays and detached trees, then follow the retaining path to the root (a timer, an event emitter, a module-level cache, a store subscription).
3. **Native heap:** Android Studio Memory Profiler (heap dump, allocation tracking) or Xcode Instruments (Leaks, Allocations, memory graph debugger) for retained activities, view controllers, bitmaps and native listeners.
4. **Fix** by removing subscriptions in cleanup, clearing timers, bounding caches, releasing native observers in `invalidate` or `onCatalystInstanceDestroy`-style hooks, and downscaling images.
5. **Prove it:** repeat the loop and confirm the counts are flat. Add a regression check where possible.

Memory pressure can also kill the app silently (the OS terminates it), so look at out-of-memory rates in the field with your crash reporter.

## Thread contention

Contention happens when work queues up behind a busy thread or a lock:

- **JavaScript thread saturation:** many renders, big JSON parsing, expensive selectors, or a flood of events (sensor streams, socket messages) each causing state updates. Symptoms: delayed taps, laggy typing, animations driven by JavaScript stuttering.
- **UI thread saturation:** heavy mount phases (creating many views at once), synchronous native work, big images, layout loops.
- **Synchronous cross-thread calls:** a synchronous TurboModule call that waits on a background thread, or native code that blocks the main thread waiting for JavaScript (a deadlock risk).
- **Native lock contention:** database writes and file I/O on the same serial queue, or shared locks.

Detection: compare per-thread timelines in Perfetto or Instruments, look for the JavaScript thread (`mqt_js`) running continuously, or the UI thread blocked in `futex`/`pthread_mutex` waits. Remedies: batch and throttle events, debounce state updates, move computation to native background threads or worklets, prefer asynchronous module calls, use `startTransition` for non-urgent updates, split big mounts with virtualisation, and keep lock scopes tiny.

## Summary

React is a reconciler whose React Native host config creates immutable C++ shadow nodes. Fabric renders, commits (layout and diffing with Yoga), then mounts native views on the UI thread. JSI gives engines and libraries direct C++ access with strict threading rules, replacing the legacy JSON bridge. Hermes precompiles bytecode and uses a concurrent generational GC, so production debugging relies on source maps and the DevTools profilers. Diagnose slowness by identifying the saturated thread, hunt leaks with before and after heap snapshots on both the JavaScript and native sides, and relieve contention by batching, deferring and moving work to the right thread.

## Knowledge check

### What are the three phases of the Fabric render pipeline?
- Parse, compile, run
- Build, link, install
- [x] Render, commit, mount
- Load, bundle, minify
Why: Render creates shadow nodes, commit runs layout and diffing, mount applies changes to native views on the UI thread.

### Why are shadow nodes immutable?
- To save disk space
- So native views cannot be created
- [x] New trees can share unchanged parts and be prepared off the UI thread without data races
- Because Yoga cannot compute layout otherwise
Why: Immutability allows structural sharing and safe preparation of the next tree on another thread, while the current tree remains valid.

### What is a key rule when using `jsi::Runtime` from native code?
- It can be used from any thread
- It must be created per function
- [x] It is not thread-safe, so JavaScript values are accessed only on the JavaScript thread
- It only supports numbers
Why: Use the call invoker to schedule work back to the JavaScript thread before touching JavaScript values.

### Why do production crash stacks from Hermes look unreadable without extra files?
- Hermes encrypts stack traces
- Release builds delete function names from native code
- [x] The bundle is compiled to bytecode, so you need source maps to map back to your source
- The crash reporter strips them
Why: Bytecode offsets do not correspond to source lines. Upload source maps with each release.

### What is the best first step when investigating a suspected memory leak?
- Rewrite the screen
- Increase the heap size
- [x] Reproduce by repeatedly opening and closing the screen and compare heap snapshots
- Disable the garbage collector
Why: Repeated navigation reveals growth, and snapshot diffs show which objects are retained and by what.

## Exercises

### Read a frame trace {medium}
A Perfetto trace shows janky frames where the main (UI) thread is busy for 40 ms inside "mountItems" creating 600 views, while the JavaScript thread is idle. Name the cause and two fixes.
Expected: A diagnosis (large mount) and fixes.
Hint: Which phase of the pipeline is it?
Solution:
```text
Cause: the mount phase is creating too many native views in one frame (for example a non-virtualised list or a huge static tree), so the UI thread exceeds its frame budget. The JavaScript thread being idle shows it is not a JS problem.
Fix 1: virtualise (FlatList or FlashList), render only visible rows, tune initialNumToRender and windowSize.
Fix 2: reduce view count (flatten wrappers, avoid unnecessary View nesting, use a single Text with nested spans), and stagger heavy screens with Suspense or progressive rendering.
```
Explain: The mount step runs on the UI thread, so its cost is proportional to the views created or updated. Identifying the phase and thread tells you whether memoisation (JavaScript) or view reduction (native) will help. Reference answer, not executed here.

### Find the retained object {medium}
A heap snapshot comparison shows 20 extra `ChatScreen` instances after opening and closing the screen 20 times. The retaining path ends at an `EventEmitter` `listeners` array. Write the fix.
Input: `emitter.addListener("message", handler)` in an effect
Expected: The listener is removed when the screen unmounts.
Hint: Return a cleanup function.
Solution:
```ts
useEffect(() => {
  const subscription = socket.addListener("message", onMessage);
  return () => subscription.remove();
}, [onMessage]);
```
Explain: The emitter lives for the whole app and holds `onMessage`, which closes over the screen's state, so each opened screen stays reachable. Removing the subscription in cleanup breaks the retaining path, after which the garbage collector can free the screen. Reference code, not executed here.

### Throttle an event flood {hard}
A sensor emits 200 events per second and each calls `setState`, saturating the JavaScript thread. Write a throttle helper that keeps at most one update per 100 ms, delivering the latest value.
Input: events at 5 ms intervals for 250 ms
Expected: About three updates instead of fifty
Hint: Keep the latest value and a timer.
Solution:
```ts
export function throttleLatest<T>(fn: (v: T) => void, ms: number) {
  let latest: T;
  let hasValue = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const flush = () => {
    timer = undefined;
    if (hasValue) { hasValue = false; fn(latest); timer = setTimeout(flush, ms); }
  };

  return (v: T) => {
    latest = v;
    hasValue = true;
    if (timer === undefined) flush();     // leading edge: deliver immediately
  };
}
```
Explain: The first event is delivered immediately; later events only store the latest value, and a single timer delivers it at most once per interval. Fifty events become a handful of renders, which keeps the JavaScript thread free. Reference code, not executed here.

## Interview

### Walk me through what happens when state changes in a React Native component. {beginner}
Short: React renders, Fabric commits the shadow tree and lays it out, then native views are updated on the UI thread.
Detail: `setState` schedules a render on the JavaScript thread. React runs the component and diffs the element tree; each host element corresponds to a C++ shadow node. Fabric creates a new immutable tree, runs Yoga layout, diffs it against the previous tree and produces a list of mutations, which the UI thread applies to the platform views. Events from the views go back to JavaScript.
Mistake: Describing the old bridge with JSON batches as the current behaviour.
Follow-up: Why is layout in C++? | What does synchronous layout enable?

### How did the old bridge differ from JSI, and why was it replaced? {intermediate}
Short: The bridge sent batched, serialised JSON asynchronously; JSI gives direct, synchronous C++ access to JavaScript.
Detail: Every call across the legacy bridge was serialised, queued and handled on another thread, so there was latency, no synchronous access, no shared memory, and all native modules initialised at start-up. JSI lets host functions and objects be called directly, TurboModules load lazily and are type-checked by codegen, and Fabric can lay out synchronously. These changes remove start-up overhead and allow concurrent React features.
Mistake: Believing JSI makes everything automatically fast. Synchronous native calls can block the JavaScript thread.
Follow-up: How does the interop layer support old modules? | What is a host object?

### How would you debug a production-only memory growth issue in a React Native app? {advanced}
Short: Reproduce in a loop, snapshot both the JavaScript and native heaps, follow retaining paths, fix, and verify with flat counts.
Detail: Confirm the scenario with field data (out-of-memory rate, memory over session length). Reproduce with a script that repeats the navigation. Take Hermes heap snapshots and compare instance counts; take native heap dumps or Instruments graphs for retained activities, view controllers and bitmaps. The retaining path usually ends at a long-lived object such as an emitter, a store, a module-level array or a native observer. Fix cleanup and bounds, verify the counts stay flat, and add monitoring on memory warnings and OOM terminations.
Mistake: Looking only at the JavaScript heap when the growth is in native image memory.
Follow-up: What can leak across the JavaScript and native boundary? | How do you tell a leak from a cache?
