---
id: f-m04
module: f-m04
title: UI Development
blurb: Compose reusable widgets, paint your own graphics, animate with implicit and explicit tools, build custom scrolling, and make the UI adaptive, accessible, localised and themed.
mins: 55
objectives: Structure a UI as small reusable widgets instead of one huge build method | Choose between implicit and explicit animations and write both | Build custom scroll effects with slivers and paint with CustomPainter | Make an interface adaptive, accessible, translated and ready for dark mode
prereqs: f-m03
links: Animations in Flutter | https://docs.flutter.dev/ui/animations ;; Accessibility | https://docs.flutter.dev/ui/accessibility ;; Internationalization | https://docs.flutter.dev/ui/internationalization ;; Slivers and custom scrolling | https://docs.flutter.dev/ui/layout/scrolling/slivers
---
## Advanced widget composition

Large screens stay readable when each widget does one job. The central technique is **composition**: build bigger widgets out of smaller ones and pass behaviour in as parameters.

```dart
class SectionCard extends StatelessWidget {
  const SectionCard({super.key, required this.title, required this.child, this.action});
  final String title;
  final Widget child;
  final Widget? action;

  @override
  Widget build(BuildContext context) => Card(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Expanded(child: Text(title, style: Theme.of(context).textTheme.titleMedium)),
              if (action != null) action!,
            ]),
            const SizedBox(height: 12),
            child,
          ]),
        ),
      );
}
```

Pass a `child` or a builder function for the variable part, and expose small, typed parameters for the rest. Two rules save you from slow, tangled UIs:

- Extract a **widget class**, not a helper method that returns a widget. A class can be `const`, gets its own element, and Flutter can skip rebuilding it. A method rebuilds with its parent every time.
- Split a widget when part of it rebuilds often (an animation, a timer) and the rest does not, so the rebuild stays small.

## Custom widgets

A custom widget is a `StatelessWidget` or `StatefulWidget` that wraps existing widgets, or, rarely, a `RenderObjectWidget` that does its own layout and painting. Nearly all custom widgets are compositions. Give them a `const` constructor, document each parameter, and take a `Key` with `super.key`.

When many widgets share spacing, radii or brand colours, put those values in a `ThemeExtension` so they follow the theme (including light and dark) instead of being hard-coded:

```dart
@immutable
class Brand extends ThemeExtension<Brand> {
  const Brand({required this.success});
  final Color success;
  @override
  Brand copyWith({Color? success}) => Brand(success: success ?? this.success);
  @override
  Brand lerp(Brand? other, double t) => Brand(success: Color.lerp(success, other?.success, t)!);
}
// theme: ThemeData(extensions: [Brand(success: Colors.green)])
// use:   Theme.of(context).extension<Brand>()!.success
```

## Reusable components

A reusable component has a small, stable API and no knowledge of the screen that hosts it. Checklist for a component library:

- It takes data and callbacks, never reaches for global state.
- It reads colours and text styles from `Theme.of(context)`.
- It handles its own states: loading, empty, error, disabled, focused.
- It is documented with a short example and covered by a widget test and a golden test.
- It is named for what it is (`PrimaryButton`, `EmptyState`), not where it is used.

Keep these in a `ui/` or `design_system/` folder and expose them through one export file.

## Custom painting

When widgets are not enough (charts, gauges, signatures, game-like visuals), draw directly on a `Canvas` with `CustomPaint` and a `CustomPainter`.

```dart
class RingPainter extends CustomPainter {
  RingPainter(this.progress, this.color);
  final double progress; // 0..1
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    final track = Paint()..style = PaintingStyle.stroke..strokeWidth = 10..color = color.withValues(alpha: 0.2);
    final arc = Paint()..style = PaintingStyle.stroke..strokeWidth = 10..strokeCap = StrokeCap.round..color = color;
    canvas.drawArc(rect.deflate(5), 0, 6.2832, false, track);
    canvas.drawArc(rect.deflate(5), -1.5708, 6.2832 * progress, false, arc);
  }

  @override
  bool shouldRepaint(RingPainter old) => old.progress != progress || old.color != color;
}

// CustomPaint(size: const Size(120, 120), painter: RingPainter(0.7, Colors.indigo))
```

`shouldRepaint` must return true only when the inputs changed, or you repaint every frame for nothing. Wrap an expensive static painting in a `RepaintBoundary` so it gets its own layer and is not repainted by its neighbours.

## Animations

Flutter animates by changing a value over time and rebuilding. It offers two families: **implicit** (declare the target, the framework animates there) and **explicit** (you control the controller). Reach for implicit first.

Every animation should respect the user's reduced-motion setting (`MediaQuery.disableAnimationsOf(context)`), and none should run offscreen.

## Implicit and explicit animations

**Implicit animations** are widgets named `AnimatedX`: change a property and they tween to it.

```dart
AnimatedContainer(
  duration: const Duration(milliseconds: 250),
  curve: Curves.easeOut,
  width: expanded ? 240 : 120,
  decoration: BoxDecoration(color: expanded ? Colors.indigo : Colors.grey, borderRadius: BorderRadius.circular(expanded ? 24 : 8)),
)
```

`AnimatedOpacity`, `AnimatedSwitcher`, `AnimatedAlign` and `TweenAnimationBuilder` follow the same pattern.

**Explicit animations** use an `AnimationController`, which needs a ticker. Mix in `SingleTickerProviderStateMixin`, create the controller in `initState`, and dispose it.

```dart
class _PulseState extends State<Pulse> with SingleTickerProviderStateMixin {
  late final AnimationController _c =
      AnimationController(vsync: this, duration: const Duration(seconds: 1))..repeat(reverse: true);
  late final Animation<double> _scale =
      Tween(begin: 0.9, end: 1.1).animate(CurvedAnimation(parent: _c, curve: Curves.easeInOut));

  @override
  void dispose() { _c.dispose(); super.dispose(); }

  @override
  Widget build(BuildContext context) =>
      ScaleTransition(scale: _scale, child: const Icon(Icons.favorite, size: 48));
}
```

Use `AnimatedBuilder` or a `*Transition` widget so only the animated subtree rebuilds, never `setState` on every tick. Use explicit animations when you need repeat, reverse, pause, sequencing or to drive several properties from one controller.

## Hero animations

A `Hero` animates a widget between two routes: give the same `tag` to a widget on each screen and Flutter flies it across during the transition.

```dart
// List screen
Hero(tag: 'cover-${book.id}', child: Image.network(book.coverUrl))
// Detail screen
Hero(tag: 'cover-${book.id}', child: Image.network(book.coverUrl, fit: BoxFit.cover))
```

Tags must be unique on a screen and equal on both sides. If a hero jumps, the two subtrees usually differ in size or shape, so use a `flightShuttleBuilder` to smooth it.

## Slivers

A **sliver** is a scrollable piece that lays itself out lazily relative to the viewport. `ListView` and `GridView` are built from them; `CustomScrollView` lets you combine several in one scroll, such as a collapsing app bar over a list over a grid.

```dart
CustomScrollView(slivers: [
  const SliverAppBar(pinned: true, expandedHeight: 180, flexibleSpace: FlexibleSpaceBar(title: Text('Library'))),
  SliverList(delegate: SliverChildBuilderDelegate((context, i) => ListTile(title: Text('Book $i')), childCount: 40)),
  SliverGrid(
    gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(crossAxisCount: 3),
    delegate: SliverChildBuilderDelegate((context, i) => ColoredBox(color: Colors.primaries[i % 18]), childCount: 30),
  ),
  const SliverToBoxAdapter(child: Padding(padding: EdgeInsets.all(24), child: Text('The end'))),
])
```

Use `SliverToBoxAdapter` to put an ordinary widget inside a sliver list, and `SliverPersistentHeader` for sticky section headers.

## Custom scrolling

Control scrolling with a `ScrollController` (position, jump and animate to an offset, listen for the end of a list), `ScrollPhysics` (bouncing, clamping, snapping), `PageView` for swipe pages, and `NotificationListener<ScrollNotification>` to react to scrolling without owning the controller.

```dart
class _FeedState extends State<Feed> {
  final _scroll = ScrollController();
  @override
  void initState() {
    super.initState();
    _scroll.addListener(() {
      if (_scroll.position.extentAfter < 400) widget.onLoadMore();
    });
  }
  @override
  void dispose() { _scroll.dispose(); super.dispose(); }
  @override
  Widget build(BuildContext context) => RefreshIndicator(
        onRefresh: widget.onRefresh,
        child: ListView.builder(controller: _scroll, itemCount: widget.items.length, itemBuilder: widget.itemBuilder),
      );
}
```

The listener loads the next page when fewer than 400 pixels remain, and `RefreshIndicator` adds pull-to-refresh. Guard `onLoadMore` against firing repeatedly while a page is already loading.

## Responsive UI

Responsive means the layout reflows to the space available. Use `LayoutBuilder` and breakpoints (for example compact below 600, medium to 840, expanded above), `Wrap` for flowing chips, `Flexible` and `Expanded` for sharing space, `AspectRatio` for media, and cap line length with `ConstrainedBox(maxWidth: ...)` so text does not stretch across a 27-inch monitor.

## Adaptive layouts

Adaptive goes further: it changes structure and behaviour per form factor and platform.

- Navigation: a `NavigationBar` at the bottom on compact widths, a `NavigationRail` at medium, a permanent drawer when expanded.
- Controls: `Switch.adaptive` and `CircularProgressIndicator.adaptive` follow the platform's look.
- Input: add hover states, keyboard shortcuts and right-click menus for desktop and web, while keeping touch targets large for phones.
- Foldables and windowing: read size from constraints, never assume a fixed device.

Decide by available space first and platform second, and keep one shared set of content widgets underneath.

## Accessibility

Flutter builds a **semantics tree** alongside the widget tree, which TalkBack on Android and VoiceOver on iOS read. Standard widgets already provide labels; add them where you draw custom UI.

```dart
Semantics(
  button: true,
  label: 'Add to favourites',
  child: GestureDetector(onTap: toggle, child: const Icon(Icons.favorite_border)),
)
```

Checklist: tap targets of at least 48 by 48 logical pixels, text contrast of at least 4.5 to 1, layouts that survive large text (`MediaQuery.textScalerOf(context)`), a label on every icon-only button (`tooltip`, or `Semantics`), meaningful reading order, no information conveyed by colour alone, and `ExcludeSemantics` for purely decorative images. Test with a screen reader, and add `meetsGuideline(androidTapTargetGuideline)` and `labeledTapTargetGuideline` checks in widget tests.

## Internationalization

Flutter's localisation uses ARB files and generated code.

```yaml
# pubspec.yaml
dependencies:
  flutter_localizations:
    sdk: flutter
  intl: any
flutter:
  generate: true
```

```yaml
# l10n.yaml
arb-dir: lib/l10n
template-arb-file: app_en.arb
output-localization-file: app_localizations.dart
```

```json
{
  "@@locale": "en",
  "greeting": "Hello, {name}",
  "@greeting": { "placeholders": { "name": { "type": "String" } } },
  "itemCount": "{count, plural, =0{No items} =1{One item} other{{count} items}}",
  "@itemCount": { "placeholders": { "count": { "type": "int" } } }
}
```

```dart
MaterialApp(
  localizationsDelegates: AppLocalizations.localizationsDelegates,
  supportedLocales: AppLocalizations.supportedLocales,
  home: const Home(),
)
// Text(AppLocalizations.of(context)!.greeting('Asha'))
```

`flutter gen-l10n` (or a build) generates `AppLocalizations`. Use ICU plural and select messages instead of string concatenation, format dates and numbers with `intl`, and use `EdgeInsetsDirectional` and `AlignmentDirectional` so layouts mirror correctly for right-to-left languages such as Arabic and Hebrew.

## Dark and light themes

Provide both themes and let the user choose between system, light and dark.

```dart
MaterialApp(
  theme: ThemeData(colorScheme: ColorScheme.fromSeed(seedColor: Colors.indigo)),
  darkTheme: ThemeData(colorScheme: ColorScheme.fromSeed(seedColor: Colors.indigo, brightness: Brightness.dark)),
  themeMode: settings.themeMode, // ThemeMode.system | light | dark
)
```

Never hard-code `Colors.white` or `Colors.black` for surfaces and text; read `colorScheme.surface` and `colorScheme.onSurface`. Check images and shadows in both modes, and persist the user's choice with the storage tools in a later module.

## Summary

Good Flutter UI is composition: small widget classes with `const` constructors, themed through `Theme` and `ThemeExtension`. Use implicit animations by default and explicit ones when you need control, slivers for rich scrolling, and `CustomPainter` for graphics that widgets cannot express. Treat responsive, adaptive, accessible, localised and themed behaviour as part of the first implementation, because retrofitting them is far more expensive.

## Knowledge check

### Why extract a widget class instead of a method that returns a widget?
- Methods cannot return widgets
- Classes run on a separate thread
- [x] A class can be `const` and gets its own element, so Flutter can skip rebuilding it
- Classes are required by `MaterialApp`
Why: A helper method is rebuilt every time its parent builds. A widget class with a `const` constructor can be reused as-is, and a rebuild can stop at that boundary.

### When is an explicit animation the better choice than an implicit one?
- When animating a container's colour once
- [x] When you need to repeat, reverse, pause or sequence, or drive several properties from one controller
- When you do not want to dispose anything
- When the animation must run on the GPU
Why: Implicit animations are ideal for "animate to this new value". Explicit animations expose an `AnimationController` for full control over timing and sequencing.

### What must be equal on two screens for a Hero animation to work?
- The widget type
- The route name
- [x] The Hero `tag`
- The widget size
Why: Flutter matches heroes between the outgoing and incoming routes by their tag, so it must be identical and unique on each screen.

### What does `shouldRepaint` control in a `CustomPainter`?
- Whether the canvas is cleared
- [x] Whether the painter must repaint when a new painter instance replaces the old one
- Which layer the painting is placed on
- Whether gestures are enabled
Why: Returning true only when the painter's inputs changed avoids pointless repaints. Returning true always repaints every time the parent rebuilds.

### Which setup makes tapping an icon-only button understandable to a screen reader?
- Making the icon larger
- Using a brighter colour
- [x] Giving it a tooltip or a `Semantics` label
- Placing it inside a `Stack`
Why: A screen reader reads the semantic label, not the picture. A tooltip or a `Semantics` label gives the button a name and role.

## Exercises

### Animate a card expanding with an implicit animation {easy}
Create a card that toggles between a 100 px and a 220 px height when tapped, animating over 300 ms with an ease-in-out curve, with no `AnimationController`.
Expected: Tapping smoothly grows and shrinks the card.
Hint: One widget already animates its own size.
Hint: Toggle a boolean in `setState`.
Solution:
```dart
class ExpandingCard extends StatefulWidget {
  const ExpandingCard({super.key});
  @override
  State<ExpandingCard> createState() => _ExpandingCardState();
}

class _ExpandingCardState extends State<ExpandingCard> {
  bool _open = false;

  @override
  Widget build(BuildContext context) => GestureDetector(
        onTap: () => setState(() => _open = !_open),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 300),
          curve: Curves.easeInOut,
          height: _open ? 220 : 100,
          width: double.infinity,
          decoration: BoxDecoration(color: Colors.indigo.shade50, borderRadius: BorderRadius.circular(16)),
          child: const Center(child: Text('Tap to toggle')),
        ),
      );
}
```
Explain: `AnimatedContainer` compares its new properties with the old ones and tweens the difference. The only state is the boolean. Reference code, not executed here.

### A collapsing header with infinite loading {hard}
Build a `CustomScrollView` with a pinned `SliverAppBar` and a lazily built list. When the user scrolls within 300 pixels of the end, append 20 more items, but never start a second load while one is running.
Expected: Items keep appearing as you scroll, with at most one load in flight.
Hint: A `ScrollController` listener can check `position.extentAfter`.
Hint: Keep an `_loading` flag and clear it when the load finishes.
Solution:
```dart
class InfiniteFeed extends StatefulWidget {
  const InfiniteFeed({super.key});
  @override
  State<InfiniteFeed> createState() => _InfiniteFeedState();
}

class _InfiniteFeedState extends State<InfiniteFeed> {
  final _controller = ScrollController();
  final _items = List.generate(20, (i) => 'Item $i');
  bool _loading = false;

  @override
  void initState() {
    super.initState();
    _controller.addListener(() {
      if (_controller.position.extentAfter < 300) _loadMore();
    });
  }

  Future<void> _loadMore() async {
    if (_loading) return;
    _loading = true;
    await Future<void>.delayed(const Duration(milliseconds: 600)); // simulate a request
    if (!mounted) return;
    setState(() {
      _items.addAll(List.generate(20, (i) => 'Item ${_items.length + i}'));
      _loading = false;
    });
  }

  @override
  void dispose() { _controller.dispose(); super.dispose(); }

  @override
  Widget build(BuildContext context) => CustomScrollView(controller: _controller, slivers: [
        const SliverAppBar(pinned: true, title: Text('Feed')),
        SliverList(delegate: SliverChildBuilderDelegate((c, i) => ListTile(title: Text(_items[i])), childCount: _items.length)),
      ]);
}
```
Explain: The `_loading` flag is set synchronously before the first `await`, so a burst of scroll events cannot start two loads. The `mounted` check protects `setState` after the widget is gone. A real version would also handle errors and the end of the data. Reference code, not executed here.

## Interview

### What is the difference between implicit and explicit animations in Flutter? {beginner}
Short: Implicit animations animate to a new value automatically; explicit animations are driven by an `AnimationController` you manage.
Detail: Implicit widgets such as `AnimatedContainer` and `TweenAnimationBuilder` own their controller and tween whenever a property changes, which makes the common case one line of code. Explicit animation exposes the controller, so you can repeat, reverse, stop, add a delay or sequence several tweens with `Interval`. Explicit animations need a `TickerProvider` (`vsync`), and the controller must be disposed. Use `AnimatedBuilder` or a transition widget so only the animated subtree rebuilds.
Mistake: Calling `setState` from an animation listener on every tick, which rebuilds the whole screen at 60 or 120 frames per second.
Follow-up: What is a Ticker and why does it need vsync? | How would you honour the reduce-motion setting?

### How do slivers work and when would you use them? {intermediate}
Short: Slivers are scroll-aware layout pieces combined in a `CustomScrollView`, used for collapsing bars, mixed lists and grids, and sticky headers.
Detail: A `ListView` is one sliver in a viewport. With `CustomScrollView` you place several slivers in one scrollable, and each lays itself out lazily based on the scroll offset and the remaining viewport. That is how a collapsing `SliverAppBar`, a list, a grid and a footer can share one scroll position. Wrap ordinary box widgets in `SliverToBoxAdapter`, and use `SliverFillRemaining` for empty states. Nesting separate scrollables inside each other causes gesture and sizing problems, so slivers are the correct tool.
Mistake: Nesting a `ListView` with `shrinkWrap: true` inside a `SingleChildScrollView`, which builds every item and loses laziness.
Follow-up: What is the difference between SliverList and ListView? | How does a pinned header work?

### How do you make a Flutter app accessible and international from the start? {advanced}
Short: Use semantic widgets and labels, correct tap targets and contrast, support text scaling, and put every string in ARB files with ICU messages and direction-aware layout.
Detail: Accessibility starts with standard widgets, which carry semantics. Add labels to icon-only and custom-painted controls, keep touch targets at 48 by 48, test with TalkBack and VoiceOver, and add `meetsGuideline` checks to widget tests. For localisation, enable `generate: true`, keep all text in ARB files with placeholders and ICU plurals, format dates and numbers through `intl`, and use directional insets so right-to-left languages mirror. Both topics are cheaper to design in than to retrofit, and both are easy to regress, so run the guideline tests and a pseudo-locale pass in CI.
Mistake: Concatenating translated fragments to build sentences, which breaks word order and plurals in other languages.
Follow-up: How would you support a user-selected language at runtime? | How do you test layouts with 200 percent text scale?
