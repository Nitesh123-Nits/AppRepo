---
id: f-m10
module: f-m10
title: Performance Optimization
blurb: Measure first, then fix: rebuild scope, const widgets, lazy lists, memory and images, the frame budget, jank, DevTools profiling, isolates, startup time and battery.
mins: 55
objectives: Explain the frame budget and recognise UI-thread and raster-thread jank | Reduce unnecessary rebuilds and allocate less per frame | Profile with Flutter DevTools in profile mode and read the results correctly | Move heavy work to isolates and reduce startup and battery cost
prereqs: f-m05
links: Performance best practices | https://docs.flutter.dev/perf/best-practices ;; Flutter DevTools | https://docs.flutter.dev/tools/devtools ;; Performance profiling | https://docs.flutter.dev/perf/ui-performance ;; Concurrency and isolates | https://dart.dev/language/concurrency
---
## The rule: measure first

Performance work without measurement is guessing. The workflow is always the same: **reproduce on a real, mid-range device in profile mode, find the bottleneck with a tool, change one thing, and measure again**. Debug mode is deliberately slow (assertions, JIT, no optimisation), and an emulator or a flagship phone hides problems your users will see. Record a baseline and keep it in a note or in CI so regressions are visible.

> [!WARN] Never judge performance in a debug build. Use `flutter run --profile` on a physical device for timing, and `--release` to confirm the final result.

## Frame rendering

A frame has a **budget**: about 16.6 ms at 60 Hz and about 8.3 ms at 120 Hz. In that time Flutter must run your Dart code (build, layout, paint into a layer tree) on the **UI thread**, and the engine must rasterise that tree on the **raster thread** (GPU work). If either side exceeds the budget the frame is late and the user sees a stutter.

```
UI thread:     build -> layout -> paint (record)  \
                                                    >  both must finish inside the frame budget
Raster thread: composite layers -> GPU draw        /
```

Two different problems, two different fixes:

- **UI thread slow:** too much Dart per frame (large rebuilds, expensive `build`, synchronous parsing, layout of huge trees). Reduce work or move it off the thread.
- **Raster thread slow:** expensive visual effects (`saveLayer`, large blurs, clipping and opacity on big areas, shader compilation, huge images). Simplify the visuals.

## Jank detection

**Jank** is any frame that misses its deadline. Find it with:

- The **Performance overlay** (`showPerformanceOverlay: true`) showing UI and raster bars; red bars mark slow frames.
- **DevTools Performance view**, which lists slow frames, and tells you whether UI or raster was the cause.
- **Timeline events** from your own code with `Timeline.startSync('name')` and `finishSync()`.
- **Frame timings in the field**: `SchedulerBinding.instance.addTimingsCallback` reports build and raster durations per frame so you can send percentiles to your analytics.

```dart
SchedulerBinding.instance.addTimingsCallback((timings) {
  for (final t in timings) {
    if (t.totalSpan > const Duration(milliseconds: 32)) {
      perfLog.slowFrame(build: t.buildDuration, raster: t.rasterDuration);
    }
  }
});
```

Report percentiles (p90, p99) of frame time, not averages, because the average hides stutters. Check scrolling, transitions and first-open animations, which are where users notice.

## Widget rebuild optimization

`build` can run many times a second, so the goal is to rebuild **less**, and to make each rebuild **cheap**.

- **Push state down.** Put `setState` or a listener in the smallest widget that changes, not the whole screen.
- **Extract widgets** into classes so unchanged subtrees can be skipped.
- **Narrow subscriptions:** `context.select`, Riverpod `select`, `BlocSelector`, `ValueListenableBuilder` for a single value.
- **Use the `child` parameter** of `AnimatedBuilder` and `*Builder` widgets so the static part is built once.
- **Keep `build` pure and cheap:** no network calls, sorting a big list, regex compilation or JSON parsing inside `build`. Compute once and store.
- **Use stable keys** in reorderable or dynamic lists so elements are reused.

```dart
// Rebuilds only the badge when count changes, not the screen.
ValueListenableBuilder<int>(
  valueListenable: unread,
  builder: (context, count, child) => Badge(label: Text('$count'), child: child),
  child: const Icon(Icons.mail), // built once
)
```

DevTools can highlight rebuilds ("Track widget rebuilds"), which shows what is repainting unexpectedly. Avoid `Opacity` over large animated subtrees (use `FadeTransition`), and `RepaintBoundary` only around parts that really repaint independently.

## Const constructors

A `const` widget is created at compile time and is **canonicalised**: the same instance is reused, and the framework can skip rebuilding a subtree whose widget instance is identical.

```dart
class Header extends StatelessWidget {
  const Header({super.key});          // const constructor
  @override
  Widget build(BuildContext context) => const Padding(
        padding: EdgeInsets.all(16),    // const
        child: Text('Todos'),           // const
      );
}
// Usage: const Header()  -> not rebuilt when the parent rebuilds
```

Add `const` wherever possible. The linter rules `prefer_const_constructors` and `prefer_const_literals_to_create_immutables` find the places, and the IDE can apply them automatically. `const` only works when every argument is a compile-time constant, so values that depend on runtime data cannot be const, and that is the reason to move static pieces into their own const widgets.

## Lazy loading

Build only what is visible. `ListView.builder`, `GridView.builder` and `SliverList` with a builder delegate create items on demand and recycle them when they scroll away. `ListView(children: [...])` with thousands of widgets builds them all.

```dart
ListView.builder(
  itemCount: items.length,
  itemExtent: 72,                 // fixed height skips per-item layout measurement
  itemBuilder: (context, i) => ProductTile(items[i]),
)
```

Other lazy techniques: provide `itemExtent` or `prototypeItem` when heights are equal, avoid `shrinkWrap: true` on long lists (it forces full layout), paginate data from the server, load images and screens on demand, and defer rarely used code with deferred imports (`import '...' deferred as x;`, mainly useful on web). Avoid building offscreen tabs eagerly unless the user needs them kept alive.

## Memory management

Dart has a garbage collector, so leaks are **references that stay alive**, not forgotten `free` calls. Typical causes:

- Controllers, streams and listeners not disposed: `AnimationController`, `TextEditingController`, `ScrollController`, `StreamSubscription`, `Timer`.
- Closures or singletons holding a `BuildContext` or a whole screen.
- Unbounded caches and lists.
- Large images kept decoded in memory.
- Platform resources: camera, sensors and native listeners.

```dart
class _ChatState extends State<Chat> {
  late final StreamSubscription<Message> _sub;
  final _input = TextEditingController();

  @override
  void initState() {
    super.initState();
    _sub = widget.messages.listen(_onMessage);
  }

  @override
  void dispose() {
    _sub.cancel();
    _input.dispose();
    super.dispose();
  }
}
```

Use the DevTools **Memory** view to take heap snapshots before and after navigating to a screen and back, and compare instance counts: a growing count of a screen's `State` class is a leak. Also set a limit on `imageCache` if you show many large images, and check `mounted` before calling `setState` after an `await`.

## Image optimization

Images are the most common cause of memory spikes and raster cost. A 4000 by 3000 photo decodes to roughly 48 MB (4 bytes per pixel) no matter how small it is displayed.

- **Decode at display size:** `Image.network(url, cacheWidth: 400)` or `ResizeImage`, so memory follows the displayed size, not the file size.
- **Serve the right size** from the server or a CDN, using a thumbnail for lists.
- **Pick the format:** WebP or AVIF for photos where supported, vector (SVG via a package) or icon fonts for simple graphics.
- **Cache** network images on disk (`cached_network_image`) and show a placeholder.
- **Precache** key images with `precacheImage` before a screen opens.
- **Avoid** layered opacity, blur and clips over large images.

```dart
Image.network(
  product.thumbUrl,
  width: 120, height: 120, fit: BoxFit.cover,
  cacheWidth: (120 * MediaQuery.devicePixelRatioOf(context)).round(),
  errorBuilder: (_, __, ___) => const Icon(Icons.broken_image),
)
```

Only set `cacheWidth` or `cacheHeight` to the size you display, otherwise the image looks blurry on high-density screens.

## Isolates

Dart code on the UI isolate shares the thread with rendering. A long synchronous task, such as parsing a 5 MB JSON file, resizing an image or encrypting data, blocks frames. An **isolate** has its own memory and event loop and runs in parallel; isolates communicate by messages.

```dart
// Short, one-off job: Isolate.run
final items = await Isolate.run(() => parseItems(rawJson));

// In Flutter code, compute() is a thin wrapper for the same idea
final decoded = await compute(parseItems, rawJson);
```

Guidelines: the function must be a top-level or static function (or a closure that captures only sendable values), messages are copied (large data has a cost, though `TransferableTypedData` and `Isolate.exit` can avoid copies), isolates do not share state or plugin instances, and spawning has a startup cost, so use them for work over roughly a few milliseconds. For a long-lived worker use `Isolate.spawn` with ports. Do not isolate trivial work. Asynchronous code (`await`) on the main isolate is not parallel: it only avoids blocking while waiting for I/O.

## Flutter DevTools

DevTools is the browser-based toolbox. Open it from the IDE or with `dart devtools`. The views you will use:

- **Inspector:** the widget tree, layout explorer, "Track widget rebuilds".
- **Performance:** frame chart, UI and raster timelines, shader compilation jank, rebuild stats.
- **CPU Profiler:** call trees and flame charts to find slow Dart functions.
- **Memory:** heap snapshots, allocation tracing, diffing between snapshots.
- **Network:** requests, timings, payload sizes.
- **Logging and App Size:** log stream and a breakdown of what makes the build large.

Connect to a **profile mode** build on a real device. Features and names move between releases, so use the DevTools documentation for the exact steps of your version.

## Performance profiling

Profile with a question in mind.

1. **Reproduce** the slow interaction repeatedly (scroll a long list, open a screen).
2. **Record** a trace in DevTools and look at the frame chart: which frames are red, and is it UI or raster?
3. **UI-bound:** open the CPU profile for those frames and find the widest functions in the flame chart. Typical culprits are heavy `build`, JSON parsing, synchronous database work, or `ListView` with `shrinkWrap`.
4. **Raster-bound:** look for `saveLayer`, big clips, blur, unscaled images and shader compilation (first-run jank).
5. **Change one thing,** repeat the same trace, and compare.
6. **Automate:** write an integration test that records frame timings with `IntegrationTestWidgetsFlutterBinding.traceAction` and fails when a percentile exceeds your budget.

Report numbers: "p90 frame build time on a mid-range Android phone went from 21 ms to 9 ms", not "feels faster". Keep Impeller or Skia differences in mind: which renderer your build uses depends on the Flutter version and platform, so check the current documentation before concluding anything about shader compilation.

## Startup optimization

Users judge you by the time from tap to usable screen. Cold start is engine start, Dart init, `main()`, first frame.

- **Keep `main()` lean:** show the first frame fast, and defer non-essential initialisation (analytics, remote config, prefetching) until after it.
- **Parallelise** independent initialisation with `Future.wait`.
- **Do not block on the network** before the first frame; render from cache and refresh.
- **Reduce work in the first screen:** fewer widgets, lazy lists, small images.
- **Keep the app small:** remove unused packages and assets, split by ABI or use app bundles, and check with the App Size tool.
- **Use a native splash screen** so there is no blank flash, and measure with `flutter run --profile --trace-startup`.

```dart
Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await LocalDb.open();                       // needed before the first screen
  runApp(const App());
  unawaited(Future.wait([Analytics.init(), RemoteConfig.fetch()])); // after the first frame is scheduled
}
```

Track cold-start time as a release metric, per device class.

## Battery optimization

Battery drain comes from the radio, GPS, CPU, screen and sensors, not from Flutter itself. What helps:

- **Batch network calls** and avoid polling; use push or longer intervals with backoff.
- **Request less location,** with the lowest accuracy and shortest duration, and stop updates when finished.
- **Stop animations** and tickers when the screen is not visible (`TickerMode`, pause on `AppLifecycleState.paused`).
- **Avoid wake locks** and constant timers; prefer platform schedulers (WorkManager) that coalesce work.
- **Throttle sensors** and unsubscribe streams.
- **Render only when needed:** continuous 120 Hz animation of a static scene wastes power.
- **Dark themes** can save power on OLED screens.

Measure with the platform tools: Android Studio Energy Profiler and Battery Historian, and Xcode Instruments (Energy Log). Check background wake-ups and radio usage, since those are usually the largest items.

## Summary

Profile on a real device in profile mode, and separate UI-thread from raster-thread problems. Rebuild less and cheaper with local state, `const`, narrow subscriptions and pure `build` methods; load lazily with builder lists; dispose everything you create; decode images at display size; and move heavy work to isolates. Track frame timing percentiles, keep startup lean, and treat battery as a measurable budget.

## Knowledge check

### Which build mode should you use to judge frame timing?
- Debug, because it shows more information
- Any mode on an emulator
- [x] Profile mode on a physical device
- Release mode with logging removed on a desktop browser
Why: Debug mode is slow by design. Profile mode keeps optimisations and still allows DevTools, and a real device shows true GPU and CPU behaviour.

### What does a `const` widget allow the framework to do?
- Run code on another thread
- Skip layout entirely
- [x] Reuse the same instance, so a rebuild can stop at that subtree
- Cache network responses
Why: Constant widgets are canonicalised, so when the parent rebuilds the framework sees an identical widget and does not rebuild its subtree.

### A 4000 by 3000 photo is shown in a 120 by 120 box. Why does memory grow?
- Network images are never freed
- `BoxFit.cover` copies the image
- [x] The image decodes at full resolution unless `cacheWidth` or a resize is used
- The widget tree keeps a second copy
Why: Decoded size depends on the pixel dimensions, not the display size. Decode at the needed size and serve smaller files.

### Which task is the best candidate for `Isolate.run`?
- Reading a single preference value
- Calling `setState`
- [x] Parsing a multi-megabyte JSON response
- Awaiting an HTTP response
Why: Parsing is CPU-bound and blocks the UI isolate. Awaiting I/O does not block, and trivial work costs more to isolate than it saves.

### What is a common cause of a memory leak in a `State` class?
- Using `const` constructors
- Calling `build` twice
- [x] Not cancelling a stream subscription or disposing a controller in `dispose`
- Using a `StatelessWidget`
Why: The undisposed object keeps references to the `State`, which prevents it from being garbage collected after the screen is closed.

## Exercises

### Narrow a rebuild {easy}
A screen rebuilds its whole `Scaffold` every second because a `Timer` calls `setState` to update a clock text. Restructure so only the clock rebuilds.
Expected: The clock is its own widget that owns the timer.
Hint: Move the state down into a small `StatefulWidget`.
Solution:
```dart
class ClockText extends StatefulWidget {
  const ClockText({super.key});
  @override
  State<ClockText> createState() => _ClockTextState();
}

class _ClockTextState extends State<ClockText> {
  late Timer _timer;
  DateTime _now = DateTime.now();

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(seconds: 1), (_) => setState(() => _now = DateTime.now()));
  }

  @override
  void dispose() {
    _timer.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Text(TimeOfDay.fromDateTime(_now).format(context));
}
```
Explain: `setState` now marks only `ClockText` as dirty, so the rest of the screen is not rebuilt. The timer is cancelled in `dispose` to avoid a leak. The parent can use `const ClockText()`. Reference code, not executed here.

### Parse JSON off the UI thread {medium}
Write a function that downloads a large JSON array and returns `List<Product>` without blocking frames, keeping the network call on the main isolate.
Expected: Decoding and mapping run inside `Isolate.run`.
Hint: Send the raw string into the isolate, return the typed list.
Solution:
```dart
List<Product> _parseProducts(String body) {
  final list = jsonDecode(body) as List<dynamic>;
  return list.map((e) => Product.fromJson(e as Map<String, dynamic>)).toList();
}

Future<List<Product>> fetchProducts(http.Client client) async {
  final response = await client.get(Uri.https('api.example.com', '/v1/products'));
  if (response.statusCode != 200) throw ApiException(response.statusCode, response.body);
  return Isolate.run(() => _parseProducts(response.body));
}
```
Explain: The network wait does not block the UI isolate, and the CPU-heavy decode runs in parallel. The returned list is copied back to the main isolate, which is cheap compared with a long frame. For small payloads the isolate startup costs more than it saves, so measure first. Reference code, not executed here.

### Choose the fix for each trace {medium}
Three traces: (a) UI thread frames take 28 ms, the flame chart shows `jsonDecode` inside `build`; (b) raster frames take 30 ms with many `saveLayer` calls around a blurred card list; (c) memory rises by 40 MB each time a gallery screen opens and closes. State the cause and fix for each.
Expected: (a) move parsing out of `build` and into an isolate or the repository; (b) remove or reduce blur and opacity layers, or use `RepaintBoundary` carefully; (c) dispose controllers and subscriptions, resize decoded images and verify with heap snapshots.
Hint: Decide first whether each problem is UI-bound, raster-bound or memory.
Solution:
```text
(a) UI-bound, expensive work in build   -> parse once in the repository or Isolate.run; build only reads data.
(b) Raster-bound, saveLayer and blur    -> drop the blur or apply it to a smaller area; avoid Opacity on large subtrees.
(c) Memory leak on screen close         -> cancel subscriptions, dispose controllers, set cacheWidth, compare heap snapshots.
```
Explain: The first step is classification from the trace, because a UI-thread fix does nothing for a raster-bound frame. Each fix is then verified by recording the same trace again. Reference answer, not executed here.

## Interview

### How do you find and fix a janky list in Flutter? {beginner}
Short: Profile in profile mode, see whether the UI or raster thread is late, then fix the cause.
Detail: Use the Performance overlay or DevTools on a real device. If UI frames are slow, look for heavy `build` methods, `shrinkWrap`, large non-lazy lists or synchronous parsing, and switch to `ListView.builder`, `const` items and isolates. If raster frames are slow, look at images that are too large, blur, opacity and clipping. Re-measure after each change.
Mistake: Profiling in debug mode, or optimising without a trace.
Follow-up: What does `itemExtent` do? | How do you detect shader compilation jank?

### Why do isolates exist in Dart, and when should you use them? {intermediate}
Short: Dart isolates have separate memory and run in parallel, so CPU-heavy work does not block the UI isolate.
Detail: Dart code in one isolate is single-threaded and cooperative, so `await` does not stop a long synchronous computation from blocking frames. `Isolate.run` or `compute` move work to another isolate and return the result by message. Data is copied, so very large messages cost, and isolates cannot share objects or use UI plugin instances directly. Use them for parsing, image processing, crypto and compression when the work takes more than a few milliseconds.
Mistake: Wrapping every async call in an isolate.
Follow-up: How do isolates communicate? | What can you not send across isolates?

### How would you reduce cold start time and keep it from regressing? {advanced}
Short: Do less before the first frame, defer the rest, render from cache, and track startup as a release metric.
Detail: Keep `main()` limited to what the first screen needs, run independent initialisation in parallel, defer analytics and remote config until after the first frame, and avoid network calls on the critical path. Reduce app size and the first screen's complexity, use a native splash screen, and measure with trace startup on mid-range devices. In CI, use an integration test or a device farm to record startup and fail on a threshold, and monitor field percentiles by device class.
Mistake: Awaiting remote configuration before showing any UI.
Follow-up: How do you decide what may be deferred? | How does app size affect startup?
