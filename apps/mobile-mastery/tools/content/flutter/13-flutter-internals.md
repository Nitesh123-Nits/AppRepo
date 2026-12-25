---
id: f-m13
module: f-m13
title: Flutter Internals
blurb: What happens between setState and pixels: the rendering pipeline, the three trees, layout and painting, Skia and Impeller, frame scheduling, the Dart VM, garbage collection, isolates, the engine and platform embedders.
mins: 55
objectives: Trace a frame from vsync to pixels through build, layout, paint and raster | Explain how Widget, Element and RenderObject trees relate and why widgets are cheap | Describe how Dart is compiled and run, how its garbage collector and isolates work | Place the framework, engine and platform embedder in the architecture and say what each owns
prereqs: f-m10
links: Flutter architectural overview | https://docs.flutter.dev/resources/architectural-overview ;; Inside Flutter | https://docs.flutter.dev/resources/inside-flutter ;; Impeller rendering engine | https://docs.flutter.dev/perf/impeller ;; Dart concurrency | https://dart.dev/language/concurrency
---
## The big picture

Flutter is three layers, each with a different owner and language:

```
Framework (Dart)         widgets, rendering, animation, gestures, Material/Cupertino
Engine (C++)             Dart runtime, Skia or Impeller, text layout, platform channels, scene composition
Embedder (per platform)  Android (Kotlin/Java + C++), iOS (Obj-C/Swift), desktop, web: window, input, event loop, surface
```

The framework describes **what** to draw. The engine knows **how** to rasterise it on a GPU. The embedder connects the engine to the operating system: it creates the surface, forwards touch and keyboard events, and provides the thread and clock the engine runs on. Because Flutter paints its own pixels instead of wrapping native widgets, the same code renders the same way on every platform.

> [!NOTE] Coming from Java: the engine plus the Dart runtime play the JVM role, the embedder is the thin native shell around it, and the framework is the library you code against.

## Flutter rendering pipeline

When state changes, Flutter does not redraw everything. It runs a pipeline once per frame, only on the parts marked dirty:

1. **Input and animation:** pointer events and ticker callbacks update state.
2. **Build:** dirty elements call `build` and produce new widget descriptions.
3. **Layout:** render objects compute sizes and positions.
4. **Paint:** render objects record drawing commands into layers (a layer tree).
5. **Composite and raster:** the layer tree is sent to the raster thread, which turns it into GPU commands and draws.

Phases 2 to 4 run in `drawFrame` on the UI thread; phase 5 runs on the raster thread. `setState`, `markNeedsLayout` and `markNeedsPaint` do not do the work immediately: they mark an object dirty and request a frame, so many changes in one event result in one pipeline run.

## Widget, Element, and RenderObject

Flutter keeps three parallel trees:

| Tree | Role | Lifetime |
|---|---|---|
| **Widget** | Immutable configuration: "a padded Text with this style" | Very short; recreated on every build |
| **Element** | The instance in the tree; holds the position, a reference to its widget and its state; decides whether to update or replace | Long; persists across rebuilds |
| **RenderObject** | Does layout, painting and hit testing | Long; updated in place |

`StatefulWidget` is a widget plus a long-lived `State` object that the element owns, which is why state survives rebuilds although the widget is recreated.

When an element rebuilds, it compares the new widget with the old one using `Widget.canUpdate`: if the **runtime type and key** are equal, it **updates** the existing element and render object with the new configuration; otherwise it throws the old subtree away and creates a new one.

```dart
static bool canUpdate(Widget oldWidget, Widget newWidget) =>
    oldWidget.runtimeType == newWidget.runtimeType && oldWidget.key == newWidget.key;
```

This is why creating widgets is cheap (they are small immutable objects), why keys matter in reorderable lists (without keys, state follows the position, not the item), and why `const` widgets help: an identical instance lets the framework stop descending. Only `RenderObjectWidget`s have a render object; `StatelessWidget` and `StatefulWidget` are compositions with no render object of their own.

## Layout and painting

Layout uses a single-pass, linear algorithm summarised as: **constraints go down, sizes go up, the parent sets the position.**

1. The parent passes `BoxConstraints` (min and max width and height) to the child.
2. The child chooses a size within those constraints and returns it.
3. The parent places the child by setting its offset.

```dart
@override
void performLayout() {
  child!.layout(constraints.loosen(), parentUsesSize: true);
  size = constraints.constrain(child!.size + const Offset(16, 16));
  (child!.parentData as BoxParentData).offset = const Offset(8, 8);
}
```

A child cannot know its position or choose its own size outside its constraints, which explains familiar errors such as "unbounded height" when a `ListView` is placed in a `Column`: the column gives infinite height, and the list wants to fill it. **Relayout boundaries** stop a layout change from propagating up the tree when the size cannot affect the parent, and layout is generally linear in the number of render objects, with intrinsic sizing (`IntrinsicHeight`) as an expensive exception.

**Painting** is a pre-order walk: each render object paints itself, then its children, recording into a `Canvas` that builds **layers**. `RepaintBoundary` creates a separate layer so a frequently repainting subtree does not force its neighbours to repaint; the compositor can then redraw only that layer. Hit testing runs in the opposite direction, from the leaf up, to find who receives a touch.

## Skia and Impeller

The engine draws using a graphics backend:

- **Skia** is a mature 2D graphics library used by Chrome and Android. It compiles shaders at runtime, the first time they are needed, which can cause a one-off stutter ("shader compilation jank") the first time an effect appears.
- **Impeller** is Flutter's own renderer. It was designed to **precompile a fixed set of shaders at build time** so there is no runtime compilation jank, and to use modern graphics APIs: Metal on Apple platforms and Vulkan on Android, with an OpenGL ES fallback for devices without Vulkan.

Which renderer is the default depends on platform and Flutter version: Impeller became the default on iOS first, and then on supported Android devices in later releases, with the Skia path remaining as a fallback in some configurations. Rendering defaults keep changing, so check the Impeller page of the documentation for your exact version, and use flags such as `--enable-impeller` or `--no-enable-impeller` to compare when diagnosing a visual or performance problem. Report a mismatch between the two as a bug.

## Frame scheduling

Flutter paints on the platform's **vsync** signal, so frames line up with the display refresh (60, 90, 120 Hz). The `SchedulerBinding` coordinates this:

1. Something requests a frame (`setState`, an animation tick, `markNeedsPaint`) via `scheduleFrame`.
2. The engine asks the embedder for vsync. When it fires, the engine calls `handleBeginFrame`.
3. **Transient callbacks** run first: tickers and animations advance to the new frame time.
4. **Microtasks** that were scheduled run.
5. **Persistent frame callbacks** run `drawFrame`: build, layout, compositing bits, paint, and semantics.
6. **Post-frame callbacks** run once afterwards (`addPostFrameCallback`), useful for work that needs the finished layout.

```dart
WidgetsBinding.instance.addPostFrameCallback((_) {
  // The first frame is laid out here: safe to measure or scroll.
});
```

If nothing is dirty, no frame is scheduled and the app uses almost no CPU. If the UI thread misses the deadline for a frame, that frame is skipped or delayed, which the user sees as jank. Input events are handled in the event loop between frames, and heavy synchronous Dart code delays both.

## Dart VM

The Dart VM runs your code in different modes:

- **JIT (just in time)** in debug builds: code is compiled as it runs, which enables **hot reload**, because the VM can swap in recompiled methods and keep the heap state. Startup is slower and execution is not as fast.
- **AOT (ahead of time)** in profile and release builds: Dart is compiled to native machine code before shipping, which gives fast startup and predictable performance. The release app contains the compiled code, a small runtime and the garbage collector, not a JIT. iOS forbids JIT, so release builds there are always AOT.
- **Snapshots** hold precompiled code and initial heap data to speed up startup.

Dart is sound null-safe and strongly typed with type inference, and the compiler can use that information (and tree shaking, which removes unused code) to produce smaller and faster binaries. Dart code is single-threaded within an isolate, driven by an **event loop** and a **microtask queue**: microtasks run first until empty, then the next event (timer, I/O, input), then microtasks again.

```dart
void main() {
  scheduleMicrotask(() => print('microtask'));
  Future(() => print('event'));
  print('sync');
}
// sync, microtask, event
```

## Garbage collection

Dart manages memory with a **generational, mostly concurrent garbage collector**, tuned for the many short-lived objects a UI creates, such as widgets.

- **Young generation (new space):** new objects are allocated here with a fast bump-pointer allocator. A **scavenger** (copying collector) runs frequently and briefly; survivors are copied, and objects that survive again are promoted.
- **Old generation:** long-lived objects. It is collected by **mark-sweep** (with concurrent marking and optional compaction), which pauses the isolate for very short periods.

The practical meaning: allocating many small short-lived objects per frame is fairly cheap, which is why Flutter can rebuild widgets so freely, but **constant heavy allocation in hot paths (inside paint, in animations, in big loops) still costs**, because it increases collection frequency. Each isolate has its own heap and collects independently, so a collection in a background isolate does not pause the UI isolate. The GC frees unreachable objects only: a listener that is still registered keeps its whole object graph alive, which is why leaks come from references, not from missing `free`. Native memory (images, GPU textures) is accounted separately and can use large amounts outside the Dart heap.

## Isolate architecture

An **isolate** is an independent Dart execution unit with its own heap, its own event loop and one thread of execution at a time. Isolates share no mutable memory: they communicate only by sending messages through ports (`SendPort`, `ReceivePort`), where data is copied (or ownership is transferred for some typed data and when an isolate exits with a result).

```dart
final result = await Isolate.run(() => heavyComputation(input)); // spawn, compute, return, exit
```

Consequences:

- No data races and no locks inside Dart code, because there is no shared mutable state.
- Isolates are cheap compared with OS threads for Dart work, and **isolates in the same group share the program code**, which lowers startup cost and memory.
- The main isolate runs your `main()` and the UI framework; plugins and `dart:ui` bindings are available there, and background isolates need to be set up separately for plugin access.
- On the web, there are no isolates: heavy work uses web workers, and `compute` runs synchronously in some setups, so check platform support.

## Engine architecture

The engine is written in C++ and provides the primitives the framework builds on:

- **Dart runtime** hosting (VM, isolates, snapshots) and the connection to `dart:ui`.
- **Rendering:** it receives a layer tree from the framework (a `Scene`), rasterises it with Skia or Impeller on the **raster thread**, and presents it.
- **Text layout and shaping** (using libraries such as HarfBuzz and ICU), fonts, and image decoding.
- **Platform channels** and message dispatch.
- **Accessibility bridge**, exposing the semantics tree to TalkBack and VoiceOver.
- **Task runners:** the engine uses several threads: the **platform thread** (main thread of the OS), the **UI thread** (runs Dart), the **raster thread** (GPU work) and an **IO thread** (image decoding and texture upload). Blocking the platform thread with native code can freeze input even when Dart is idle.

Because the engine, not the OS, draws the pixels, a platform update cannot restyle your widgets, but you must also reimplement platform behaviours in the framework (for example text selection handles and scroll physics).

## Platform embedding

The embedder hosts the engine in a native app. On Android it is a `FlutterActivity` or `FlutterFragment` (with a `FlutterEngine`) that owns a surface view or texture view; on iOS a `FlutterViewController` with a `FlutterEngine`. Desktop uses GLFW or native windows, and the web uses a JavaScript runtime with its own renderer.

Embedder responsibilities: create the rendering surface; supply vsync and the thread runners; translate native input events into Flutter pointer and key events; forward lifecycle changes (`resumed`, `paused`) to `AppLifecycleState`; implement platform channels and plugin registration; and handle accessibility and text input (the IME).

**Add-to-app** embeds a Flutter module into an existing native app: you create and cache a `FlutterEngine`, present a Flutter view where you need it, and pass data through channels or Pigeon. Pre-warming the engine reduces the first-screen delay, at the cost of memory. A **custom embedder** (for example on embedded devices) implements the engine's C embedder API to bring Flutter to a new platform.

## Summary

A frame runs from vsync through animation, build, layout and paint on the UI thread, and then rasterisation on the raster thread. The widget tree is cheap, immutable configuration; elements keep the instances and decide between update and replace, and render objects do layout using "constraints down, sizes up". The engine renders with Skia or Impeller, the Dart VM runs JIT in debug and AOT in release with a generational GC, isolates share nothing, and the embedder connects it all to the operating system.

## Knowledge check

### Which statement about the three trees is correct?
- Widgets are long-lived and mutable
- Elements are recreated on every build
- [x] Widgets are cheap immutable descriptions; elements persist and update render objects
- RenderObjects exist for every widget
Why: Widgets are rebuilt freely. Elements hold the long-lived instances and state, and only `RenderObjectWidget`s create render objects.

### When does an element reuse the existing element and render object for a new widget?
- Always
- When the widgets have the same hash code
- [x] When the new widget has the same runtime type and key
- When the parent is a `StatefulWidget`
Why: `Widget.canUpdate` compares runtime type and key. If they differ, the old subtree is disposed and a new one is created.

### What is the Flutter layout rule?
- Parents choose the child's size, children choose position
- Children set their own constraints
- [x] Constraints go down, sizes go up, and the parent sets the position
- Layout is computed on the raster thread
Why: The parent passes constraints, the child picks a size within them, and the parent positions the child.

### Why does hot reload work in debug mode but not in release mode?
- Release builds are encrypted
- Hot reload needs a network connection
- [x] Debug uses the JIT, which can patch code in a running VM, while release is AOT-compiled
- Release has no Dart code
Why: The JIT can replace method bodies while keeping the heap. An AOT binary contains fixed native code.

### Why can code in a background isolate not modify a list owned by the main isolate?
- Lists are immutable in Dart
- Isolates run on the same thread
- [x] Isolates have separate heaps and communicate only by messages
- The garbage collector locks the list
Why: Isolates share no mutable memory. A message sends a copy (or transfers ownership), which removes the need for locks.

## Exercises

### Predict the output order {easy}
Predict what this prints and explain the order.
```dart
void main() {
  print('1');
  Future(() => print('2'));
  scheduleMicrotask(() => print('3'));
  Future.microtask(() => print('4'));
  print('5');
}
```
Expected: 1, 5, 3, 4, 2
Hint: Synchronous code first, then the microtask queue, then the event queue.
Solution:
```text
1
5
3
4
2
```
Explain: `print('1')` and `print('5')` run synchronously. When `main` finishes, the event loop drains all microtasks in the order they were scheduled (3, then 4), and only then takes the next event from the event queue, where `Future(...)` placed its callback (2). Reference answer; it can be verified by running it with `dart run`.

### Find the layout error {medium}
Why does this throw "Vertical viewport was given unbounded height", and how do you fix it?
```dart
Column(children: [
  const Text('Items'),
  ListView(children: items.map(ItemTile.new).toList()),
])
```
Expected: An explanation using constraints, and a corrected layout.
Hint: A `Column` gives its children unbounded height.
Solution:
```dart
Column(children: [
  const Text('Items'),
  Expanded(
    child: ListView(children: items.map(ItemTile.new).toList()),
  ),
])
```
Explain: A `Column` lays out its non-flex children with unbounded height. A `ListView` wants to be as tall as its constraints allow, which is infinite, so layout fails. `Expanded` gives the list the remaining finite height. `shrinkWrap: true` would also stop the error but forces the whole list to build, which loses laziness. Reference code, not executed here.

### Why does the state move to the wrong item? {hard}
A list of `Draggable` or checkbox rows with local state in a `StatefulWidget` loses its state mapping when items are reordered. Explain why, and fix it.
Expected: A fix using a stable `Key`.
Hint: Think about `canUpdate` and which element is paired with which widget.
Solution:
```dart
ReorderableListView(
  onReorder: onReorder,
  children: [
    for (final todo in todos)
      CheckTile(key: ValueKey(todo.id), todo: todo), // a stable key per item
  ],
)
```
Explain: Without keys, widgets of the same type at the same position satisfy `canUpdate`, so each element (and its `State`) stays at its position while the widgets above it change. After a reorder, the state of position 0 is now attached to a different item. A stable `ValueKey(todo.id)` makes the framework pair the element with the widget carrying the same key, so state follows the item. Reference code, not executed here.

## Interview

### Explain Widget, Element and RenderObject. {beginner}
Short: A widget is an immutable description, an element is its instance in the tree, and a render object does layout and painting.
Detail: Widgets are recreated on each build and are cheap. The element tree persists, holds the `State` of stateful widgets, and compares new widgets to old using runtime type and key to decide between updating and replacing. Render objects, created by `RenderObjectWidget`s, compute sizes and paint. This separation lets Flutter rebuild descriptions freely while updating only what changed.
Mistake: Believing `build` creates new UI objects on screen each time.
Follow-up: What does a `GlobalKey` do? | Which widgets have no render object?

### What happens between calling `setState` and pixels appearing? {intermediate}
Short: The element is marked dirty and a frame is scheduled; on vsync the pipeline runs build, layout, paint, then the raster thread draws.
Detail: `setState` runs the callback, marks the element dirty and asks the scheduler for a frame. On the next vsync the engine begins a frame: animations tick, dirty elements rebuild, render objects marked for layout recompute size and position, and those marked for paint record into layers. The layer tree is sent to the raster thread where Skia or Impeller issue GPU commands, and the result is presented. If the UI thread overruns its budget, the frame is late.
Mistake: Thinking `setState` redraws synchronously.
Follow-up: What is a relayout boundary? | How can you run code after a frame?

### How do Dart's compilation modes and garbage collector shape performance? {advanced}
Short: JIT gives hot reload in debug, AOT gives fast startup and steady performance in release, and a generational GC makes short-lived allocations cheap.
Detail: In debug the VM compiles on the fly, so it is slower but supports hot reload. Release builds ship AOT machine code, which also satisfies iOS rules against JIT. The young generation uses a copying scavenger that is quick when most objects die young, which suits widget churn. Old-space collection is mostly concurrent, with short pauses. Each isolate has its own heap, so background isolates do not stall the UI isolate when they collect. Avoid allocation in hot paths and release references so objects can be reclaimed.
Mistake: Benchmarking in debug mode and optimising the wrong things.
Follow-up: How do isolates share code but not data? | What memory does the Dart GC not see?
