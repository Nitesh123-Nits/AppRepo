---
id: f-m03
module: f-m03
title: Flutter Fundamentals
blurb: Widgets, layout, input, navigation and theming: everything you need to build a multi-screen app with Flutter's core toolkit.
mins: 60
objectives: Build screens by composing widgets and reading the layout rules | Choose between StatelessWidget and StatefulWidget and use the widget lifecycle correctly | Create forms with validation, handle gestures and navigate between screens | Apply a theme and build layouts that adapt to different screen sizes
prereqs: f-m01, f-m02
links: Introduction to widgets | https://docs.flutter.dev/get-started/fundamentals/widgets ;; Layouts in Flutter | https://docs.flutter.dev/ui/layout ;; Navigation and routing | https://docs.flutter.dev/ui/navigation ;; Forms | https://docs.flutter.dev/cookbook/forms
---
## Flutter widgets

In Flutter, almost everything is a widget: a button, a padding, a theme, a gesture detector, the app itself. A widget is a small immutable object that describes part of the UI for a given configuration. You build screens by nesting widgets into a **widget tree**, and Flutter turns that description into pixels.

> [!WARN] Version note: the examples import `package:flutter/material.dart`. Flutter 3.50 deprecates the bundled Material and Cupertino libraries in favour of the `material_ui` and `cupertino_ui` packages. The code still works; see the migration guide in the official release notes when you upgrade.

Two rules shape everything: **composition over inheritance** (you wrap and combine widgets rather than extend them) and **everything is rebuilt cheaply** (widgets are throw-away descriptions; the framework reuses the expensive objects underneath).

## StatelessWidget

A `StatelessWidget` depends only on its constructor arguments and the inherited data it reads from the tree. Given the same inputs it always builds the same UI.

```dart
class Greeting extends StatelessWidget {
  const Greeting({super.key, required this.name});
  final String name;

  @override
  Widget build(BuildContext context) => Text('Hello, $name');
}
```

Make widgets stateless whenever you can, and give them a `const` constructor so Flutter can skip rebuilding them.

## StatefulWidget

A `StatefulWidget` owns mutable state that can change while it is on screen. The widget itself is still immutable; the mutable data lives in a separate `State` object that survives rebuilds.

```dart
class Counter extends StatefulWidget {
  const Counter({super.key});
  @override
  State<Counter> createState() => _CounterState();
}

class _CounterState extends State<Counter> {
  int _count = 0;

  @override
  Widget build(BuildContext context) => FilledButton(
        onPressed: () => setState(() => _count++),
        child: Text('Tapped $_count times'),
      );
}
```

`setState` tells Flutter the state changed and schedules a rebuild. Keep `setState` callbacks small and synchronous; do the slow work first, then update state.

## Widget lifecycle

A `State` object moves through a predictable sequence:

1. `createState`, then `initState`: runs once. Initialise controllers and subscriptions here.
2. `didChangeDependencies`: runs after `initState` and whenever an inherited widget you read changes.
3. `build`: runs whenever the UI needs to be described, possibly many times per second. It must be fast and free of side effects.
4. `didUpdateWidget`: runs when the parent rebuilds and passes new configuration.
5. `deactivate`, then `dispose`: runs once at the end. Cancel timers and subscriptions and dispose controllers here.

```dart
class _ClockState extends State<Clock> {
  late final Timer _timer;
  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(seconds: 1), (_) => setState(() {}));
  }
  @override
  void dispose() {
    _timer.cancel();
    super.dispose();
  }
  @override
  Widget build(BuildContext context) => Text(DateTime.now().toIso8601String());
}
```

Anything you create in `initState` that holds resources must be released in `dispose`, or it leaks.

## BuildContext

`BuildContext` is a handle to a widget's location in the tree. Its main use is looking things up the tree: `Theme.of(context)`, `MediaQuery.of(context)`, `Navigator.of(context)`, `ScaffoldMessenger.of(context)`. The lookup starts at that widget and walks upward, so a context above a `Scaffold` cannot find that `Scaffold`. When you need a lower context, wrap the code in a `Builder`.

After an `await`, the widget may have left the screen, so check `if (!context.mounted) return;` before using the context again.

## MaterialApp

`MaterialApp` is the root of a Material-style app. It wires up the theme, the navigator and routes, localisation, and the initial `home` screen.

```dart
void main() => runApp(const MyApp());

class MyApp extends StatelessWidget {
  const MyApp({super.key});
  @override
  Widget build(BuildContext context) => MaterialApp(
        title: 'Notes',
        theme: ThemeData(colorScheme: ColorScheme.fromSeed(seedColor: Colors.indigo)),
        home: const HomePage(),
      );
}
```

## Scaffold

`Scaffold` provides the standard page structure: `appBar`, `body`, `floatingActionButton`, `drawer`, `bottomNavigationBar` and the place where snack bars appear.

```dart
Scaffold(
  appBar: AppBar(title: const Text('Notes')),
  body: const NoteList(),
  floatingActionButton: FloatingActionButton(
    onPressed: () => ScaffoldMessenger.of(context)
        .showSnackBar(const SnackBar(content: Text('New note'))),
    child: const Icon(Icons.add),
  ),
)
```

## Container

`Container` is a convenience widget that combines padding, margin, size, alignment and decoration (colour, border, radius, shadow). Use it when you need several of those at once; use a focused widget such as `Padding`, `SizedBox`, `DecoratedBox` or `ColoredBox` when you need only one, because they are lighter and clearer.

```dart
Container(
  padding: const EdgeInsets.all(16),
  margin: const EdgeInsets.symmetric(vertical: 8),
  decoration: BoxDecoration(
    color: Colors.indigo.shade50,
    borderRadius: BorderRadius.circular(12),
  ),
  child: const Text('A card-like box'),
)
```

## Row and Column

Flutter's layout rule is short: **constraints go down, sizes go up, the parent sets the position.** A parent passes min and max width and height to a child, the child picks a size within them, and the parent places it.

`Row` lays children out horizontally and `Column` vertically. Each has a main axis (the direction of layout) and a cross axis, controlled by `mainAxisAlignment`, `crossAxisAlignment` and `mainAxisSize`.

```dart
Column(
  crossAxisAlignment: CrossAxisAlignment.start,
  children: [
    const Text('Title', style: TextStyle(fontSize: 20)),
    const SizedBox(height: 8),
    Row(children: const [Icon(Icons.schedule), SizedBox(width: 4), Text('5 min')]),
  ],
)
```

The most common error here is an overflow: a `Row` whose children are wider than the screen shows a yellow and black stripe. The fix is almost always `Expanded`, `Flexible`, `Wrap`, or making the content scroll.

## Stack

`Stack` paints children on top of each other. Use `Positioned` to pin a child to an edge or `Align` to place it by fraction, such as a badge on an avatar or text over an image.

```dart
Stack(
  alignment: Alignment.center,
  children: [
    Image.asset('assets/cover.jpg', fit: BoxFit.cover),
    const Positioned(right: 8, top: 8, child: Icon(Icons.favorite, color: Colors.white)),
  ],
)
```

## Expanded and Flexible

Inside a `Row`, `Column` or `Flex`, `Expanded` forces a child to fill the remaining space (shared by `flex` factor), while `Flexible` lets a child take up to that space but allows it to be smaller.

```dart
Row(children: [
  const Icon(Icons.search),
  Expanded(child: TextField()),      // takes everything left over
  const SizedBox(width: 8),
  const Flexible(child: Text('Long label that may shrink')),
])
```

A text field directly inside a `Row` without `Expanded` throws an "unbounded width" error, because the row gives it infinite width. This is one of the most common Flutter layout exceptions.

## ListView and GridView

`ListView` scrolls a list of children. For long or unknown-length lists use the builder constructor, which creates items lazily as they scroll into view.

```dart
ListView.builder(
  itemCount: notes.length,
  itemBuilder: (context, i) => ListTile(
    title: Text(notes[i].title),
    subtitle: Text(notes[i].preview),
    onTap: () {},
  ),
)

GridView.builder(
  gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(crossAxisCount: 2, mainAxisSpacing: 8, crossAxisSpacing: 8),
  itemCount: photos.length,
  itemBuilder: (context, i) => Image.network(photos[i].url, fit: BoxFit.cover),
)
```

Never put a `ListView` directly inside a `Column` without a bounded height (wrap it in `Expanded`), and avoid `shrinkWrap: true` on very long lists because it defeats lazy building.

## Text and Image

`Text` displays a string with a `TextStyle`; prefer styles from `Theme.of(context).textTheme` so the app stays consistent. `Image` loads pictures from assets, the network, files or memory.

```dart
Text('Total', style: Theme.of(context).textTheme.titleLarge, maxLines: 1, overflow: TextOverflow.ellipsis)
Image.asset('assets/logo.png', width: 96)
Image.network('https://example.com/a.jpg', fit: BoxFit.cover, errorBuilder: (_, __, ___) => const Icon(Icons.broken_image))
```

Declare local assets in `pubspec.yaml`:

```yaml
flutter:
  assets:
    - assets/logo.png
    - assets/images/
```

## Buttons

Material 3 provides `FilledButton` (primary action), `FilledButton.tonal`, `ElevatedButton`, `OutlinedButton`, `TextButton`, `IconButton` and `FloatingActionButton`. A button is disabled when its `onPressed` is null.

```dart
FilledButton.icon(
  onPressed: isValid ? submit : null,
  icon: const Icon(Icons.send),
  label: const Text('Send'),
)
```

Style a button through `styleFrom` or the theme rather than wrapping it in extra containers.

## Input fields

`TextField` collects text. A `TextEditingController` lets you read and set the value; a `FocusNode` controls focus. Always dispose controllers you create.

```dart
class _SearchState extends State<Search> {
  final _controller = TextEditingController();
  @override
  void dispose() { _controller.dispose(); super.dispose(); }
  @override
  Widget build(BuildContext context) => TextField(
        controller: _controller,
        keyboardType: TextInputType.text,
        textInputAction: TextInputAction.search,
        decoration: const InputDecoration(labelText: 'Search', prefixIcon: Icon(Icons.search)),
        onSubmitted: (q) => debugPrint(q),
      );
}
```

Set `keyboardType`, `obscureText` for passwords, `autofillHints` for autofill and `inputFormatters` to restrict characters.

## Forms and validation

A `Form` groups fields and validates them together through a `GlobalKey<FormState>`. `TextFormField` takes a `validator` that returns an error message or null.

```dart
final _formKey = GlobalKey<FormState>();

Form(
  key: _formKey,
  child: Column(children: [
    TextFormField(
      decoration: const InputDecoration(labelText: 'Email'),
      keyboardType: TextInputType.emailAddress,
      validator: (v) => (v == null || !v.contains('@')) ? 'Enter a valid email' : null,
    ),
    FilledButton(
      onPressed: () {
        if (_formKey.currentState!.validate()) { /* submit */ }
      },
      child: const Text('Continue'),
    ),
  ]),
)
```

Keep validators pure and reusable, and validate again on the server because client checks are only a convenience.

## Gesture detection

`GestureDetector` wraps any widget and reports taps, long presses, drags and scales. `InkWell` adds the Material ripple and should be preferred for tappable Material surfaces.

```dart
GestureDetector(
  onTap: () => debugPrint('tap'),
  onLongPress: () => debugPrint('hold'),
  onPanUpdate: (d) => debugPrint('${d.delta}'),
  child: const FlutterLogo(size: 64),
)
```

Make tap targets at least 48 by 48 logical pixels so they are usable, and give them a semantic label for screen readers.

## Navigation

Flutter navigation is a stack of screens managed by the `Navigator`. Push a route to open a screen and pop to go back; a push returns a `Future` that completes with the result when the screen closes.

```dart
final saved = await Navigator.of(context).push<bool>(
  MaterialPageRoute(builder: (_) => const EditNote()),
);
if (!context.mounted) return;
if (saved == true) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Saved')));

// in EditNote:
Navigator.of(context).pop(true);
```

## Routes

Named routes map strings to screens:

```dart
MaterialApp(
  initialRoute: '/',
  routes: {
    '/': (_) => const HomePage(),
    '/settings': (_) => const SettingsPage(),
  },
)
// Navigator.of(context).pushNamed('/settings');
```

Named routes are fine for small apps. When you need deep links, URL paths on the web, path parameters or nested navigation, use a declarative router such as the `go_router` package, covered in the state and architecture modules.

## Themes

A `ThemeData` defines colours, typography and component styles for the whole app. Generate a coherent colour scheme from one seed colour and provide a dark variant.

```dart
MaterialApp(
  theme: ThemeData(colorScheme: ColorScheme.fromSeed(seedColor: Colors.indigo)),
  darkTheme: ThemeData(colorScheme: ColorScheme.fromSeed(seedColor: Colors.indigo, brightness: Brightness.dark)),
  themeMode: ThemeMode.system,
  home: const HomePage(),
)
```

Read colours with `Theme.of(context).colorScheme.primary` instead of hard-coding them, and override a subtree with a nested `Theme`.

## Responsive layouts

Phones, tablets and the web all run the same code, so layouts must adapt. Use the available space, not the device model.

```dart
LayoutBuilder(builder: (context, constraints) {
  final wide = constraints.maxWidth >= 720;
  return wide
      ? Row(children: [const SizedBox(width: 280, child: Sidebar()), const Expanded(child: Content())])
      : const Content();
})
```

`MediaQuery.sizeOf(context)` gives the window size, `LayoutBuilder` gives the parent's constraints (better for reusable widgets), `Wrap` flows children onto new lines, and `Expanded`/`Flexible` share space. Test with a narrow phone, a tablet and a desktop window, and with large text scale.

## Summary

Everything is a widget: immutable descriptions composed into a tree. Prefer `StatelessWidget` with `const` constructors, use `StatefulWidget` only for state that changes, and respect the lifecycle: set up in `initState`, release in `dispose`. Layout follows one rule (constraints down, sizes up), `Row`, `Column`, `Stack`, `Expanded` and the lazy list builders cover most screens, `Form` with validators handles input, `Navigator` handles screens, and `ThemeData` plus `LayoutBuilder` keep the app consistent and responsive.

## Knowledge check

### What is the layout rule that Flutter follows?
- Children set their own position and size
- [x] Constraints go down, sizes go up, and the parent sets the position
- Sizes go down and constraints go up
- The root widget lays out every child directly
Why: A parent passes constraints to a child, the child chooses a size within them, and the parent decides where to place it. Most overflow and unbounded-size errors come from forgetting this rule.

### Where should you cancel a Timer or dispose a TextEditingController created in `initState`?
- In `build`
- In `didUpdateWidget`
- [x] In `dispose`
- In `createState`
Why: `dispose` runs once when the State is removed permanently, so it is the place to release resources. Doing it in `build` would run repeatedly.

### A `TextField` placed directly in a `Row` throws an unbounded width error. What is the usual fix?
- Wrap the `Row` in a `Container`
- Use a `StatefulWidget`
- [x] Wrap the `TextField` in `Expanded`
- Set `shrinkWrap: true`
Why: A `Row` gives its children unbounded width along the main axis. `Expanded` gives the field a bounded share of the remaining space.

### Why use `ListView.builder` instead of `ListView(children: [...])` for a long list?
- It supports more item types
- [x] It builds only the items that are visible, saving memory and build time
- It disables scrolling
- It sorts the items automatically
Why: The builder constructor creates children lazily as they scroll into view, so a list of thousands of items stays cheap.

### After `await`ing inside an event handler, what should you check before using `context` again?
- `context.size`
- `context.runtimeType`
- [x] `context.mounted`
- `context.widget`
Why: The widget may have been removed while the await was pending. Using a context that is no longer mounted can throw or act on the wrong screen.

## Exercises

### A profile header with Row, Column and Expanded {easy}
Build a widget with an avatar on the left, then a name (bold) and a role (grey) stacked on the right, and a trailing "Follow" button. The text must truncate with an ellipsis instead of overflowing on a narrow screen.
Expected: On a 320 px wide screen the layout does not overflow and long names show an ellipsis.
Hint: The text column needs a bounded width, so wrap it in `Expanded`.
Hint: Set `maxLines: 1` and `overflow: TextOverflow.ellipsis` on the name.
Solution:
```dart
class ProfileHeader extends StatelessWidget {
  const ProfileHeader({super.key, required this.name, required this.role});
  final String name, role;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.all(16),
      child: Row(children: [
        const CircleAvatar(radius: 24, child: Icon(Icons.person)),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(name, style: t.titleMedium, maxLines: 1, overflow: TextOverflow.ellipsis),
              Text(role, style: t.bodySmall),
            ],
          ),
        ),
        FilledButton(onPressed: () {}, child: const Text('Follow')),
      ]),
    );
  }
}
```
Explain: The `Row` gives the `Expanded` column whatever width remains after the avatar, spacing and button, so the text is bounded and can ellipsize. Without `Expanded` the column would request unlimited width and overflow. Reference code, not executed here.

### A validated sign-in form {medium}
Create a form with email and password fields. Email must contain `@`, the password must have at least 8 characters, and the "Sign in" button should show a snack bar "Welcome" only when both are valid.
Expected: Invalid input shows inline errors and no snack bar.
Hint: Use `Form` with a `GlobalKey<FormState>` and a `validator` on each `TextFormField`.
Hint: Call `validate()` in the button handler and only continue when it returns true.
Solution:
```dart
class SignIn extends StatefulWidget {
  const SignIn({super.key});
  @override
  State<SignIn> createState() => _SignInState();
}

class _SignInState extends State<SignIn> {
  final _formKey = GlobalKey<FormState>();

  @override
  Widget build(BuildContext context) => Form(
        key: _formKey,
        child: Column(children: [
          TextFormField(
            decoration: const InputDecoration(labelText: 'Email'),
            keyboardType: TextInputType.emailAddress,
            validator: (v) => (v == null || !v.contains('@')) ? 'Enter a valid email' : null,
          ),
          TextFormField(
            decoration: const InputDecoration(labelText: 'Password'),
            obscureText: true,
            validator: (v) => (v == null || v.length < 8) ? 'At least 8 characters' : null,
          ),
          FilledButton(
            onPressed: () {
              if (_formKey.currentState!.validate()) {
                ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Welcome')));
              }
            },
            child: const Text('Sign in'),
          ),
        ]),
      );
}
```
Explain: `validate()` runs every field's validator and shows the returned text under the field, returning false if any failed. The snack bar is shown only on the success path. The widget must sit below a `Scaffold` for the snack bar to appear. Reference code, not executed here.

### Switch between a list and a two-pane layout {hard}
Build a screen that shows a list of items. On narrow widths (under 720 px) tapping an item pushes a detail screen; on wide widths it shows the list on the left and the selected item's detail on the right, with no navigation.
Expected: Resizing the window across 720 px switches layouts, and the selected item stays selected.
Hint: Keep the selected index in state, and choose the layout with `LayoutBuilder`.
Hint: Only the narrow layout needs `Navigator.push`.
Solution:
```dart
class MasterDetail extends StatefulWidget {
  const MasterDetail({super.key, required this.items});
  final List<String> items;
  @override
  State<MasterDetail> createState() => _MasterDetailState();
}

class _MasterDetailState extends State<MasterDetail> {
  int? _selected;

  Widget _list(void Function(int) onTap) => ListView.builder(
        itemCount: widget.items.length,
        itemBuilder: (_, i) => ListTile(
          title: Text(widget.items[i]),
          selected: i == _selected,
          onTap: () => onTap(i),
        ),
      );

  @override
  Widget build(BuildContext context) => LayoutBuilder(builder: (context, c) {
        if (c.maxWidth >= 720) {
          return Row(children: [
            SizedBox(width: 280, child: _list((i) => setState(() => _selected = i))),
            const VerticalDivider(width: 1),
            Expanded(child: Center(child: Text(_selected == null ? 'Select an item' : widget.items[_selected!]))),
          ]);
        }
        return _list((i) {
          setState(() => _selected = i);
          Navigator.of(context).push(MaterialPageRoute(
            builder: (_) => Scaffold(appBar: AppBar(), body: Center(child: Text(widget.items[i]))),
          ));
        });
      });
}
```
Explain: `LayoutBuilder` reads the space this widget actually gets, so it adapts inside any parent, unlike `MediaQuery`, which reads the whole window. The selection lives in `State`, so it survives a resize. Reference code, not executed here.

## Interview

### What is the difference between StatelessWidget and StatefulWidget? {beginner}
Short: A stateless widget is configured only by its inputs; a stateful widget has a `State` object that holds mutable data and can trigger rebuilds with `setState`.
Detail: Both kinds of widget are immutable configuration objects that Flutter recreates freely. The difference is the `State` object: for a `StatefulWidget`, Flutter keeps one `State` instance alive in the element tree across rebuilds, so fields on it persist. `setState` marks the element dirty and schedules a rebuild. Choose stateless by default, and stateful only for local, ephemeral UI state such as a text controller, an animation or a selected tab. Shared or app-wide state belongs in a state-management solution.
Mistake: Putting business data in a StatefulWidget's State and passing it around by callbacks through many layers.
Follow-up: What happens to State when the parent rebuilds? | How does a Key affect State reuse?

### Why do you get an "unbounded height" or "unbounded width" error, and how do you fix it? {intermediate}
Short: A widget that wants to be as large as possible is placed in a parent that gives infinite space on that axis, so it needs a bound from `Expanded`, `SizedBox`, or a scroll-aware layout.
Detail: A `Column` gives its children unbounded height, and a `Row` unbounded width. A `ListView` inside a `Column`, or a `TextField` inside a `Row`, tries to fill that infinite space and fails. Wrap the child in `Expanded` or `Flexible` to give it a share of the leftover space, give it a fixed `SizedBox`, or replace the parent with something that scrolls. Reading the error message helps: it names the widget and the constraint that was unbounded.
Mistake: Adding `shrinkWrap: true` everywhere, which makes a long list build all its items at once.
Follow-up: What is the difference between Expanded and Flexible? | When is `SliverList` a better choice?

### How would you build one screen that works on a phone, a tablet and the web? {advanced}
Short: Drive the layout from the available constraints with `LayoutBuilder`, use breakpoints, share the content widgets, and test text scaling and resizing.
Detail: Define a few width breakpoints and build a small set of layouts (single column, two panes, a navigation rail on wide screens), while the actual content widgets are shared and stateless. Use `LayoutBuilder` for widget-level decisions and `MediaQuery` for window-level ones. Avoid checking the platform to decide layout; check the space. Keep tap targets large, support keyboard and mouse hover on desktop and web, and verify with large text and landscape. For navigation, an adaptive scaffold switches between bottom navigation and a navigation rail.
Mistake: Branching on `Platform.isAndroid` or on a device name instead of on available width, which breaks on foldables and resizable windows.
Follow-up: How do you keep selection state when the layout changes? | How do you test responsive layouts automatically?
