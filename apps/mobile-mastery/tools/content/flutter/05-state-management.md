---
id: f-m05
module: f-m05
title: State Management
blurb: Where state lives and how to share it: setState, InheritedWidget, Provider, Riverpod, BLoC and Cubit, GetX, and a way to choose between them.
mins: 55
objectives: Separate ephemeral state from app state and place each where it belongs | Implement the same feature with setState, Provider, Riverpod and Cubit | Handle loading, data and error states for asynchronous work without race conditions | Choose a state management approach and a dependency injection style for a project
prereqs: f-m03
links: State management overview | https://docs.flutter.dev/data-and-backend/state-mgmt/intro ;; State management options | https://docs.flutter.dev/data-and-backend/state-mgmt/options ;; Riverpod | https://pub.dev/packages/flutter_riverpod ;; flutter_bloc | https://pub.dev/packages/flutter_bloc
---
## What state is and where it lives

**State** is any data that can change what the user sees. Flutter's own guidance splits it in two:

- **Ephemeral (local) state** belongs to one widget: the selected tab, whether a card is expanded, text in a field, an animation's progress. Keep it inside that widget.
- **App (shared) state** is needed in several places or must survive navigation: the logged-in user, the cart, settings, cached data. It needs a home outside any single widget.

Flutter is declarative: `UI = f(state)`. You change state, and the framework rebuilds the UI from it. The whole subject of state management is deciding who owns each piece of state, who can change it, and who is notified.

> [!NOTE] Coming from Spring: shared state is like a singleton or session-scoped bean, ephemeral state is like a local variable, and a state-management package is both your IoC container and your event mechanism for the UI.

## setState

`setState` is the built-in tool for ephemeral state. It marks one `State` object dirty so its `build` runs again.

```dart
class _LikeButtonState extends State<LikeButton> {
  bool _liked = false;
  @override
  Widget build(BuildContext context) => IconButton(
        isSelected: _liked,
        icon: const Icon(Icons.favorite_border),
        selectedIcon: const Icon(Icons.favorite),
        onPressed: () => setState(() => _liked = !_liked),
      );
}
```

It stops scaling when the state must be read by distant widgets, when many callbacks are passed down through intermediate widgets ("prop drilling"), or when business logic is tangled into UI classes. That is the signal to lift state out.

## InheritedWidget

`InheritedWidget` is the framework mechanism underneath most packages. It exposes data to every descendant, and widgets that read it are rebuilt when it changes.

```dart
class CartScope extends InheritedWidget {
  const CartScope({super.key, required this.cart, required super.child});
  final Cart cart;

  static Cart of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<CartScope>()!.cart;

  @override
  bool updateShouldNotify(CartScope old) => cart != old.cart;
}
```

`dependOnInheritedWidgetOfExactType` registers the caller as a dependent, which is what triggers its rebuild. Writing these by hand is verbose and the data is immutable, so in practice you use a package built on it, such as Provider.

## Provider

`provider` wraps `InheritedWidget` and a `ChangeNotifier` so that you get a simple object-based model.

```dart
class CartModel extends ChangeNotifier {
  final List<Item> _items = [];
  List<Item> get items => List.unmodifiable(_items);
  double get total => _items.fold(0, (s, i) => s + i.price);

  void add(Item item) { _items.add(item); notifyListeners(); }
}

void main() => runApp(ChangeNotifierProvider(create: (_) => CartModel(), child: const App()));

// In a widget:
final total = context.watch<CartModel>().total;   // rebuilds when it changes
context.read<CartModel>().add(item);              // one-off call, no rebuild
final count = context.select<CartModel, int>((c) => c.items.length); // rebuild only on this value
```

Rules of thumb: `watch` in `build`, `read` in callbacks, and `select` to narrow rebuilds. Provider is small and easy to learn, but its lookups happen at runtime by type, so a missing provider is a runtime error, not a compile error.

## Riverpod

Riverpod, by the same author, removes Provider's runtime lookup problems: providers are global, compile-safe declarations that do not depend on the widget tree, so they can be read from anywhere, overridden in tests and combined.

```dart
final counterProvider = NotifierProvider<Counter, int>(Counter.new);

class Counter extends Notifier<int> {
  @override
  int build() => 0;
  void increment() => state++;
}

void main() => runApp(const ProviderScope(child: App()));

class CounterPage extends ConsumerWidget {
  const CounterPage({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final count = ref.watch(counterProvider);
    return FilledButton(
      onPressed: () => ref.read(counterProvider.notifier).increment(),
      child: Text('$count'),
    );
  }
}
```

`ref.watch` subscribes and rebuilds, `ref.read` reads once, and providers can watch other providers to build a dependency graph. Check the package changelog for the version you install, because the API has been simplified between major releases; the `Notifier` and `AsyncNotifier` classes shown here are the current style.

## BLoC

BLoC (Business Logic Component) separates logic from the UI with streams: the UI sends **events**, the bloc emits **states**. The `flutter_bloc` package provides the glue. It is verbose but very explicit, which suits large teams and heavily tested logic.

```dart
sealed class CounterEvent {}
class Incremented extends CounterEvent {}

class CounterBloc extends Bloc<CounterEvent, int> {
  CounterBloc() : super(0) {
    on<Incremented>((event, emit) => emit(state + 1));
  }
}

// BlocProvider(create: (_) => CounterBloc(), child: ...)
// BlocBuilder<CounterBloc, int>(builder: (context, count) => Text('$count'))
// context.read<CounterBloc>().add(Incremented());
```

Events make every state change traceable and testable with the `bloc_test` package, and `on<Event>` supports transformers such as debounce or restartable handling.

## Cubit

A `Cubit` is a bloc without events: you call methods that `emit` new states. It has far less boilerplate and covers most screens.

```dart
sealed class ProfileState {}
class ProfileLoading extends ProfileState {}
class ProfileLoaded extends ProfileState { ProfileLoaded(this.user); final User user; }
class ProfileFailed extends ProfileState { ProfileFailed(this.message); final String message; }

class ProfileCubit extends Cubit<ProfileState> {
  ProfileCubit(this._repo) : super(ProfileLoading());
  final UserRepository _repo;

  Future<void> load() async {
    emit(ProfileLoading());
    try {
      emit(ProfileLoaded(await _repo.me()));
    } catch (e) {
      emit(ProfileFailed('Could not load your profile'));
    }
  }
}
```

Model states as a sealed class and `switch` over them in the UI, so the compiler forces you to handle loading, success and failure. Start with a Cubit and move to a Bloc only when you need an event log or event transformers.

## GetX

GetX bundles state management (reactive `.obs` variables and `Obx`), routing and dependency injection in one package, using a global `Get.put` and `Get.find`.

```dart
class CounterController extends GetxController {
  final count = 0.obs;
  void increment() => count++;
}
// final c = Get.put(CounterController());
// Obx(() => Text('${c.count}'))
```

It is fast to start with, but it relies on global access, mixes unrelated concerns, and is harder to test and reason about at scale. Many teams choose Riverpod or BLoC for long-lived codebases. Check the package's current maintenance status before adopting any dependency this central.

## State management comparison

| Approach | Boilerplate | Testability | Scales to large teams | Best for |
|---|---|---|---|---|
| `setState` | None | Widget tests | No | Ephemeral, local UI state |
| InheritedWidget | High | Good | Hand-rolled | Learning, framework internals |
| Provider | Low | Good | Medium | Small and medium apps |
| Riverpod | Low to medium | Excellent (overrides) | Yes | Most new apps, async-heavy apps |
| Cubit | Medium | Excellent | Yes | Teams that like explicit state classes |
| BLoC | High | Excellent | Yes | Complex flows needing an event log |
| GetX | Low | Weaker | Debatable | Prototypes, solo projects |

There is no single winner. Pick one primary approach per app, keep it consistent, and use `setState` for purely local state alongside it.

## State lifecycle

State has a lifetime, and bugs appear when a lifetime is wrong: too short (the cart resets when the user navigates) or too long (a screen's data lingers and leaks).

- **Scope state at the lowest widget that needs it.** Provide app-wide models at the root, screen models at the screen.
- **Dispose what you create.** `BlocProvider` closes blocs for you, `ChangeNotifierProvider` disposes notifiers it created, and Riverpod's `autoDispose` providers release state when nothing listens.
- **Do not hold a `BuildContext` in state objects,** because the widget can be gone.
- **Decide what survives:** navigation (kept in memory), process death (needs persistence, see local storage), or app restart (needs a database).

## Dependency injection

State classes should receive their collaborators instead of creating them, so you can swap a fake in tests.

```dart
final dioProvider = Provider((ref) => Dio(BaseOptions(baseUrl: 'https://api.example.com')));
final userRepositoryProvider = Provider((ref) => UserRepository(ref.watch(dioProvider)));

// Test: ProviderScope(overrides: [userRepositoryProvider.overrideWithValue(FakeUserRepository())], child: ...)
```

Three common styles: **constructor injection** (explicit, plain Dart), **provider-based** (Provider or Riverpod as the container) and a **service locator** such as `get_it` (a global registry; convenient but hides dependencies). Prefer constructor injection at the edges and use a container to wire it together, much as Spring does for you.

## Managing application-wide state

Typical global state: the authenticated session, theme and locale, feature flags, the current tenant, and a shopping cart. Keep it small, model it as an immutable value or a notifier with a narrow API, expose read access broadly and write access through methods, and persist what must outlive the process.

```dart
final sessionProvider = NotifierProvider<SessionNotifier, Session?>(SessionNotifier.new);

class SessionNotifier extends Notifier<Session?> {
  @override
  Session? build() => null; // load a stored session here in a real app
  void signedIn(Session s) => state = s;
  void signedOut() => state = null;
}
```

Redirect to sign-in by watching the session in your router, so every protected screen reacts to logout in one place.

## Managing asynchronous state

Network and database calls take time and can fail, so the state of a screen is really one of loading, data, or error. Model that explicitly.

```dart
final todosProvider = AsyncNotifierProvider<TodosNotifier, List<Todo>>(TodosNotifier.new);

class TodosNotifier extends AsyncNotifier<List<Todo>> {
  @override
  Future<List<Todo>> build() => ref.watch(todoRepositoryProvider).fetchAll();

  Future<void> add(String title) async {
    final repo = ref.read(todoRepositoryProvider);
    state = await AsyncValue.guard(() async {
      await repo.add(title);
      return repo.fetchAll();
    });
  }
}

// In the UI:
ref.watch(todosProvider).when(
  data: (todos) => TodoList(todos),
  loading: () => const CircularProgressIndicator(),
  error: (e, _) => ErrorView(onRetry: () => ref.invalidate(todosProvider)),
);
```

Watch for these traps: a **stale response** overwriting a newer one (cancel or ignore older requests, for example by keying on the query), **double submits** (disable the button while loading), **errors swallowed silently** (always surface a retry), and **work continuing after the screen closed** (cancel tokens or `autoDispose`). `FutureBuilder` and `StreamBuilder` are fine for a single local async value, but create the future once, not inside `build`.

## Summary

Keep ephemeral state in the widget with `setState` and lift shared state out. `InheritedWidget` is the mechanism, Provider is the light wrapper, Riverpod adds compile-safe, testable providers, Cubit and BLoC bring explicit state classes, and GetX trades structure for speed. Scope state to the smallest owner, dispose what you create, inject collaborators so tests can replace them, and model asynchronous work as loading, data and error so the UI handles every case.

## Knowledge check

### Which kind of state should stay inside a single widget with `setState`?
- The logged-in user
- The shopping cart
- [x] Whether a card is currently expanded
- The cached list of products
Why: Whether a card is expanded is ephemeral UI state used by one widget. The user, the cart and cached data are shared app state needed in many places.

### With Provider, which call should you use inside a button's `onPressed` handler?
- `context.watch<T>()`
- `context.select<T, R>(...)`
- [x] `context.read<T>()`
- `context.dependOnInheritedWidgetOfExactType`
Why: `read` obtains the object once without subscribing, which is correct in callbacks. `watch` inside a callback is an error and would cause unnecessary rebuilds in `build`.

### What is the main difference between a Cubit and a Bloc?
- A Cubit uses streams and a Bloc does not
- [x] A Cubit exposes methods that emit states; a Bloc receives events and maps them to states
- A Bloc cannot be tested
- A Cubit can only hold an integer
Why: Both emit states through a stream. A Bloc adds an explicit event type, which gives an event log and transformers such as debounce at the cost of more code.

### Why is it risky to start an API call inside `build` with `FutureBuilder(future: fetch(), ...)`?
- `FutureBuilder` is deprecated
- The future cannot return a list
- [x] `build` can run many times, so the call may repeat on every rebuild
- It always blocks the UI thread
Why: A new future is created on each build. Create the future once (in `initState` or a provider) and pass that same future to the builder.

### How does dependency injection improve testability?
- It makes code run faster
- [x] A test can pass a fake collaborator instead of the real one
- It removes the need for interfaces
- It stores state between test runs
Why: When a class receives its dependencies, a test supplies a fake repository or client and runs without network or database access.

## Exercises

### A counter with Riverpod {easy}
Using `flutter_riverpod`, build a counter with a `Notifier<int>`, a page that shows the value, and two buttons to increment and reset it.
Expected: Tapping Increment updates the number; Reset returns it to 0.
Hint: Expose methods on the notifier that assign `state`.
Hint: The page should be a `ConsumerWidget`.
Solution:
```dart
final counterProvider = NotifierProvider<Counter, int>(Counter.new);

class Counter extends Notifier<int> {
  @override
  int build() => 0;
  void increment() => state++;
  void reset() => state = 0;
}

class CounterPage extends ConsumerWidget {
  const CounterPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final count = ref.watch(counterProvider);
    return Column(mainAxisSize: MainAxisSize.min, children: [
      Text('$count', style: Theme.of(context).textTheme.displayMedium),
      FilledButton(onPressed: ref.read(counterProvider.notifier).increment, child: const Text('Increment')),
      TextButton(onPressed: ref.read(counterProvider.notifier).reset, child: const Text('Reset')),
    ]);
  }
}
```
Explain: `ref.watch` makes the page rebuild when the value changes. Passing `ref.read(...).increment` as a tear-off reads the notifier once while building the buttons, which is fine because the notifier instance is stable. The app must be wrapped in a `ProviderScope`. Reference code, not executed here.

### A search Cubit that ignores stale responses {hard}
Write a `SearchCubit` that emits `loading`, `results` or `failure`. If the user types quickly, only the response for the latest query may update the state.
Expected: Results for an older query never replace results for a newer one.
Hint: Remember the latest query in a field and compare it after the await.
Hint: Ignore empty queries by emitting an idle state.
Solution:
```dart
sealed class SearchState {}
class SearchIdle extends SearchState {}
class SearchLoading extends SearchState {}
class SearchResults extends SearchState { SearchResults(this.items); final List<String> items; }
class SearchFailure extends SearchState {}

class SearchCubit extends Cubit<SearchState> {
  SearchCubit(this._api) : super(SearchIdle());
  final Future<List<String>> Function(String) _api;
  String _latest = '';

  Future<void> search(String query) async {
    _latest = query;
    if (query.trim().isEmpty) { emit(SearchIdle()); return; }
    emit(SearchLoading());
    try {
      final items = await _api(query);
      if (query != _latest) return; // a newer query started: drop this result
      emit(SearchResults(items));
    } catch (_) {
      if (query == _latest) emit(SearchFailure());
    }
  }
}
```
Explain: Network responses can arrive out of order. Comparing the query that started the call with the most recent one discards stale answers. In production you would also debounce the input and cancel the request. Reference code, not executed here.

## Interview

### How do you decide between setState, Provider, Riverpod and BLoC? {beginner}
Short: Use `setState` for local UI state, and choose one shared-state tool by team size, testing needs and how complex the data flow is.
Detail: Local state such as a selected tab does not need a library. For shared state, Provider or Riverpod fit most apps: Riverpod adds compile-safe, global, easily overridden providers and strong async support. Cubit or BLoC fit teams that want explicit state classes and traceable transitions, especially in large codebases with strict architecture rules. The best choice is the one the team will apply consistently, with a clear convention for where logic lives. Avoid mixing several global approaches in one app.
Mistake: Adopting a heavyweight pattern for a small app, or putting business logic directly in widgets.
Follow-up: What are the downsides of a service locator? | How do you migrate gradually from Provider to Riverpod?

### What is the difference between `watch`, `read` and `select`? {intermediate}
Short: `watch` subscribes and rebuilds on change, `read` gets the current value once, and `select` subscribes to only one part of the value.
Detail: In both Provider and Riverpod, calling `watch` in `build` registers a dependency so the widget rebuilds when the value changes. `read` should be used in event handlers and lifecycle callbacks, where subscribing would be wrong. `select` narrows the subscription, for example only the item count of a cart, so unrelated changes do not rebuild the widget. Using `read` in `build` causes stale UI, and using `watch` in a callback is an error in Provider.
Mistake: Calling `read` in `build` to avoid rebuilds, which leaves the UI out of date.
Follow-up: How would you find unnecessary rebuilds? | What does `autoDispose` do?

### How do you handle loading, error and success states, and avoid race conditions? {advanced}
Short: Model the state as a sealed type or `AsyncValue`, disable duplicate actions, and discard or cancel stale responses.
Detail: Represent the result of an operation as one of loading, data or error, so the UI cannot forget a case. Prevent double submits by ignoring taps while loading. For searches and fast-changing inputs, debounce the input and compare the request identity after the await, or cancel the in-flight request with a cancel token, so an older response cannot replace a newer one. Surface errors with a retry action, log them, and keep the previous data visible while refreshing when that is better for the user. Tie request lifetimes to the screen with `autoDispose` or by closing the Cubit.
Mistake: Storing separate `isLoading`, `data` and `error` booleans that can contradict each other.
Follow-up: When would you keep stale data on screen during a refresh? | How do you test a cubit that makes network calls?
