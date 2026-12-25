---
id: f-m08
module: f-m08
title: Architecture and Design Patterns
blurb: Structure a Flutter app so it stays testable and changeable: Clean Architecture, MVVM, repositories, dependency injection, SOLID, feature-first modules and folder layouts, mapped from layered Spring MVC.
mins: 55
objectives: Map Spring MVC layers to Flutter layers and place each responsibility correctly | Apply Clean Architecture dependency rules with a repository and use cases | Compare MVVM and MVC and implement a view model with injected dependencies | Choose between feature-first, layer-first and modular structures for a team
prereqs: f-m05
links: Architecture guide | https://docs.flutter.dev/app-architecture ;; Architecture case study | https://docs.flutter.dev/app-architecture/case-study ;; Dart effective design | https://dart.dev/effective-dart/design ;; Dart packages and workspaces | https://dart.dev/tools/pub/workspaces
---
## Mapping Spring MVC to Flutter

You already know a layered backend. Flutter apps use the same ideas with different names, and the same rule: **dependencies point inward, and each layer has one reason to change**.

| Spring Boot | Flutter |
|---|---|
| `@RestController` (HTTP in, JSON out) | Widget / screen (user input in, pixels out) |
| Request DTO / response DTO | Form state, UI state classes |
| `@Service` (business logic) | Use case or domain service; view model for presentation logic |
| `@Repository` / Spring Data | Repository over data sources (API client, database) |
| Entity | Domain model |
| `@Configuration`, `@Autowired` | Dependency injection container or constructor wiring |
| `@ControllerAdvice` | Central error mapping, `FlutterError.onError` |

The big difference: the Flutter client is stateful and event-driven. A screen has a long life, many events and asynchronous results arriving later. The architecture therefore needs an explicit place for **UI state**, which a request-scoped controller never needed.

## Separation of concerns

Split by reason to change:

- **UI** changes when the design changes: widgets, layout, animations.
- **Presentation logic** changes when the screen behaviour changes: what to show while loading, how to validate a form, what a tap does.
- **Domain logic** changes when business rules change: pricing, eligibility, calculations.
- **Data** changes when the server or storage changes: endpoints, JSON, SQL, caching.

A widget that calls `http.get`, parses JSON and decides discounts is four layers in one class. It cannot be tested without a device, and any change touches everything. Aim for widgets that only render state and forward events.

## SOLID principles

SOLID applies to Dart exactly as in Java:

- **Single responsibility:** one class, one reason to change. A `ProfileViewModel` does not format dates for the network.
- **Open/closed:** add behaviour by adding a class, not by editing a switch. A new payment method is a new `PaymentStrategy`.
- **Liskov substitution:** a `FakeUserRepository` must behave like the real one from the caller's view.
- **Interface segregation:** small interfaces. A screen that only reads should not depend on a repository's write methods.
- **Dependency inversion:** high-level code depends on abstractions. The domain defines `abstract interface class UserRepository`; the data layer implements it.

```dart
abstract interface class UserRepository {
  Future<User> me();
  Future<void> updateName(String name);
}

class ApiUserRepository implements UserRepository {
  ApiUserRepository(this._api);
  final UserApi _api;
  @override
  Future<User> me() async => User.fromDto(await _api.fetchMe());
  @override
  Future<void> updateName(String name) => _api.patchMe({'name': name});
}
```

Every class in Dart is also an implicit interface, so you can `implements` a concrete class in a test, but an explicit abstraction documents intent.

## Dependency injection

Constructor injection works with no framework: a class receives what it needs.

```dart
class ProfileViewModel extends ChangeNotifier {
  ProfileViewModel(this._users, this._analytics);
  final UserRepository _users;
  final Analytics _analytics;
  // ...
}
```

Something must create and wire the objects, called the **composition root**, normally in `main()` or a provider tree. Options: a Riverpod or Provider graph, `get_it` as a service locator, or manual wiring with a small `AppContainer`. Prefer the explicit options as the app grows, because a service locator hides what a class depends on and failures appear at runtime. In tests you replace the real implementations with fakes at the composition root, which is the same job Spring test slices do.

## MVC

In classic MVC the **controller** receives input, updates the **model**, and picks the **view**. On Flutter this appears as a widget calling methods on a controller class that mutates a model. It works for small screens but the controller tends to know about the view's lifecycle and the model is often mutable and shared, so state changes become hard to trace. GetX-style apps commonly follow this shape. It suits prototypes, but as screens gain asynchronous work and many states, teams usually move to MVVM or a unidirectional pattern.

## MVVM

MVVM separates the **view** (widgets) from the **view model** (presentation state and commands) and the **model** (domain and data). The view observes the view model and rebuilds; the view model never imports Flutter widgets.

```dart
class TodoViewModel extends ChangeNotifier {
  TodoViewModel(this._repo);
  final TodoRepository _repo;

  List<Todo> _items = const [];
  bool _loading = false;
  AppFailure? _failure;

  List<Todo> get items => _items;
  bool get loading => _loading;
  AppFailure? get failure => _failure;

  Future<void> load() async {
    _loading = true; _failure = null; notifyListeners();
    try {
      _items = await _repo.all();
    } on AppFailure catch (f) {
      _failure = f;
    } finally {
      _loading = false; notifyListeners();
    }
  }
}
```

The widget does `context.watch<TodoViewModel>()` and renders `loading`, `failure` or `items`. Testing the view model needs no widget tree. The Flutter architecture guide recommends this shape (view, view model, repository, service), which Cubits and Riverpod notifiers also fit: the Cubit **is** the view model.

## Repository pattern

A repository gives the domain a collection-like interface over one or more data sources and hides where the data comes from.

```dart
class TodoRepositoryImpl implements TodoRepository {
  TodoRepositoryImpl(this._remote, this._local);
  final TodoApi _remote;
  final TodoDao _local;

  @override
  Stream<List<Todo>> watch() => _local.watchAll().map((rows) => rows.map(Todo.fromRow).toList());

  @override
  Future<void> refresh() async => _local.replaceAll((await _remote.fetchAll()).map((d) => d.toRow()));
}
```

It owns caching, mapping from DTO to domain model, and offline behaviour. Callers see only domain objects and typed failures. This is the Spring Data idea, except it is allowed to combine a network and a database.

## Service layer

A **service** wraps a capability that is not a data collection: authentication, push notifications, location, analytics, a payment SDK. It gives it a Dart interface so the rest of the app is independent of the plugin.

```dart
abstract interface class LocationService {
  Future<Position?> current();
}

class GeolocatorLocationService implements LocationService {
  @override
  Future<Position?> current() async => /* call the plugin, handle permissions, map errors */ null;
}
```

Services are what you fake in tests and swap when a vendor changes. Keep them thin and free of UI. When business rules combine several repositories and services (for example "place order"), put that logic in a use case or domain service, as you would in a Spring `@Service`.

## Clean Architecture

Clean Architecture organises code in concentric layers with one rule: **source code dependencies point only inward**.

```
presentation  ->  domain  <-  data
(widgets, view     (entities,     (repository impls,
 models)            use cases,     API clients, DAOs,
                    repository     DTOs, mappers)
                    interfaces)
```

- **Domain:** entities, value objects, use cases and repository interfaces. Pure Dart, no Flutter, no JSON, no SQL.
- **Data:** implements the domain's interfaces and talks to the network and storage.
- **Presentation:** widgets and view models that call use cases.

```dart
class PlaceOrder {
  PlaceOrder(this._orders, this._payments);
  final OrderRepository _orders;
  final PaymentService _payments;

  Future<Order> call(Cart cart) async {
    if (cart.isEmpty) throw const EmptyCart();
    final receipt = await _payments.charge(cart.total);
    return _orders.create(cart, receipt);
  }
}
```

The benefit is that the rules can be tested in milliseconds and survive a change of backend or UI. The cost is boilerplate: mappers, interfaces and files. For a screen that only lists server data, a use case that forwards one call adds nothing, so skip it. Apply the full structure where real rules live.

## Domain-driven design fundamentals

Domain-driven design (DDD) is useful in the client when the business has real rules. The fundamentals:

- **Ubiquitous language:** use the business's words in classes (`Policy`, `Claim`, `Premium`), not technical ones (`DataItem`).
- **Entity:** has an identity that persists as its data changes (`Order` with an id).
- **Value object:** defined by its values, immutable (`Money(amount, currency)`).
- **Aggregate:** a cluster treated as one unit with a root that guards invariants (`Cart` guards its items).
- **Bounded context:** an area where terms have one meaning (billing and shipping may both have an `Address`, with different rules).

```dart
class Money {
  const Money(this.minor, this.currency);
  final int minor; // amount in the smallest unit, avoids floating point error
  final String currency;
  Money operator +(Money o) {
    if (o.currency != currency) throw ArgumentError('Currency mismatch');
    return Money(minor + o.minor, currency);
  }
}
```

Put rules inside the model so invalid states cannot exist, instead of scattering `if` checks across widgets. Do not apply DDD ceremony to a simple CRUD app.

## Feature-first architecture

Feature-first groups files by **what the app does**, so everything for one feature is in one place.

```
lib/
  features/
    auth/
      data/        domain/        presentation/
    todos/
      data/        domain/        presentation/
    profile/
      ...
  shared/        # design system, utilities, widgets used by many features
  main.dart
```

Benefits: a developer working on "todos" opens one folder, features can be owned by different people, and a whole feature can be deleted or extracted into a package. Features should not import each other's internals; they communicate through shared interfaces or navigation.

## Layer-first architecture

Layer-first groups files by **technical role**:

```
lib/
  models/   repositories/   services/   view_models/   screens/   widgets/
```

It is easy to understand at the start and common in tutorials. As the app grows, one feature's files are scattered across six folders, and unrelated screens end up with accidental dependencies on each other. A practical rule: layer-first is acceptable for apps with a handful of screens, and feature-first (with layers inside each feature) is better beyond that. Many teams use feature-first at the top level and layer-first inside each feature.

## Modular architecture

A modular architecture splits the app into separate Dart packages, each with its own `pubspec.yaml`, in the same repository.

```
app/                 # the Flutter application, composition root
packages/
  core_network/      # Dio setup, interceptors, failures
  design_system/     # theme, widgets
  feature_auth/
  feature_todos/
```

The compiler then enforces boundaries: `feature_todos` cannot import `feature_auth` unless the `pubspec.yaml` says so. Modules enable parallel builds and analysis, team ownership and reuse. The costs are more configuration, versioning and cross-package refactors. Dart pub workspaces can link local packages in one repository. Start with folders inside one package and extract packages when boundaries have proven stable.

## Scalable folder structures

A structure that scales has clear rules, not a fixed template:

- **Group by feature first,** then by layer inside the feature.
- **Keep `shared` small** and free of feature knowledge. If three features need the same thing, move it there; if only one does, leave it.
- **Public API per feature:** one file (`todos.dart`) exports what others may use; everything else is private by convention or by package.
- **Mirror `lib/` under `test/`** so a test is easy to find.
- **Generated code** stays out of review and is rebuilt in CI.
- **Name by role:** `todo_repository.dart`, `todo_view_model.dart`, `todo_screen.dart`.

Write the rules down in the repository, and enforce import rules with lints or a custom check, because conventions that are not checked erode.

## Summary

Treat a Flutter app like a layered backend with an extra layer for UI state: widgets render, view models hold presentation state, use cases carry rules, repositories hide data sources, and services wrap platform capabilities. Dependencies point inward, abstractions are owned by the domain, and wiring happens in one composition root. Group by feature, split into packages when boundaries are stable, and use the lightest structure that keeps the rules testable.

## Knowledge check

### In Clean Architecture, which direction do source code dependencies point?
- From domain to presentation
- From domain to data
- [x] Inward, toward the domain
- Any direction, as long as tests pass
Why: The domain defines interfaces and rules and knows nothing about widgets, JSON or SQL. Presentation and data depend on the domain, not the reverse.

### What is the main benefit of an MVVM view model over logic in a widget?
- It makes widgets build faster
- It removes the need for state
- [x] Presentation logic can be tested without a widget tree
- It replaces the repository
Why: A view model is plain Dart that exposes state and commands, so unit tests can drive it without rendering anything.

### Which statement about the repository pattern is true?
- It must always call the network
- It returns raw JSON to the UI
- [x] It hides whether data comes from the network, a database or a cache
- It replaces the need for models
Why: Callers see domain objects. The repository decides when to read from the cache, fetch from the server and write back.

### When is a use case class not worth creating?
- When business rules combine several repositories
- When the app has more than one screen
- [x] When it only forwards a single repository call with no logic
- When you write tests
Why: A pass-through class adds files without adding value. Use cases earn their place when they hold rules or coordinate several collaborators.

### What is a reasonable reason to extract features into separate packages?
- To make the app smaller at runtime
- Because every app needs at least ten packages
- [x] To enforce dependency boundaries and allow team ownership and independent analysis
- To avoid writing tests
Why: Separate `pubspec.yaml` files make illegal imports a build error, and clear ownership scales across teams. The cost is configuration, so do it when boundaries are stable.

## Exercises

### Invert a dependency {easy}
A `CheckoutViewModel` creates `StripeClient()` inside its constructor. Refactor it so it depends on an abstraction and can be tested with a fake.
Expected: The view model accepts a `PaymentService`; a test passes a fake.
Hint: Define an interface, implement it with the Stripe code, and inject it.
Solution:
```dart
abstract interface class PaymentService {
  Future<Receipt> charge(Money amount);
}

class StripePaymentService implements PaymentService {
  StripePaymentService(this._client);
  final StripeClient _client;
  @override
  Future<Receipt> charge(Money amount) => _client.createCharge(amount.minor, amount.currency);
}

class CheckoutViewModel extends ChangeNotifier {
  CheckoutViewModel(this._payments);
  final PaymentService _payments;

  Future<void> pay(Money total) async {
    final receipt = await _payments.charge(total);
    // update state with the receipt, then notifyListeners()
  }
}

class FakePaymentService implements PaymentService {
  @override
  Future<Receipt> charge(Money amount) async => Receipt('test-receipt');
}
```
Explain: The view model now depends on an abstraction it can name, and the concrete Stripe class is chosen at the composition root. This is dependency inversion: the high-level policy no longer knows about the vendor. Reference code, not executed here.

### An immutable Money value object {medium}
Implement `Money` with minor units and currency, `+`, `-`, value equality, and a rule that mixing currencies throws.
Input: Money(1050,'INR') + Money(250,'INR'); Money(100,'INR') + Money(100,'USD')
Expected: Money(1300,'INR'); the second throws an `ArgumentError`
Hint: Override `==` and `hashCode`.
Solution:
```dart
@immutable
class Money {
  const Money(this.minor, this.currency);
  final int minor;
  final String currency;

  Money operator +(Money o) => Money(minor + _same(o).minor, currency);
  Money operator -(Money o) => Money(minor - _same(o).minor, currency);

  Money _same(Money o) {
    if (o.currency != currency) {
      throw ArgumentError('Currency mismatch: $currency vs ${o.currency}');
    }
    return o;
  }

  @override
  bool operator ==(Object other) =>
      other is Money && other.minor == minor && other.currency == currency;

  @override
  int get hashCode => Object.hash(minor, currency);

  @override
  String toString() => '$minor $currency';
}
```
Explain: Storing integer minor units avoids floating point rounding. Value equality lets state management detect real changes, and the invariant is enforced inside the type, so no caller can create a mixed-currency sum. Reference code, not executed here.

### Choose a structure {medium}
A team of eight is building an app with authentication, payments, a catalogue, orders and a profile. Propose a top-level structure, say what is shared, and state one rule that stops features depending on each other's internals.
Expected: A feature-first layout with a small shared area and a stated import rule.
Hint: Think about who owns each feature and what must be reused.
Solution:
```text
lib/
  app/                 # main.dart, router, composition root, theme wiring
  shared/
    design_system/     # buttons, text styles, spacing
    network/           # Dio setup, interceptors, AppFailure
    storage/           # secure storage and database setup
  features/
    auth/      {data, domain, presentation}   + auth.dart (public API)
    catalogue/ {data, domain, presentation}   + catalogue.dart
    orders/    {data, domain, presentation}   + orders.dart
    payments/  {data, domain, presentation}   + payments.dart
    profile/   {data, domain, presentation}   + profile.dart
```
Explain: Each feature has an owner and a single public file. The rule is "import another feature only through its public file, and features depend on `shared` but never the reverse". It can be enforced with lints or by extracting each feature into its own package later. Reference layout, not executed here.

## Interview

### How does Flutter architecture compare with a layered Spring Boot application? {beginner}
Short: The layers are the same idea: presentation, domain, data. Flutter adds explicit UI state because screens are long-lived and asynchronous.
Detail: Widgets play the controller and view role, repositories are the same pattern, and the dependency injection container wires everything. The new element is the view model or Cubit that holds screen state across rebuilds and async results. Dependency direction and testing strategy are the same: depend on interfaces, fake the outer layers in tests, keep business rules framework-free.
Mistake: Putting API calls and business rules directly inside widgets.
Follow-up: Where would you put input validation? | How do you handle errors consistently?

### When would you use Clean Architecture, and when is it too much? {intermediate}
Short: Use it where there are real business rules and multiple data sources; skip layers for simple server-driven screens.
Detail: The domain layer pays off when rules are complex, change often, or must be shared across apps. The cost is mappers and interfaces. A pragmatic approach is to apply the structure per feature: keep a simple view model and repository for CRUD screens and introduce use cases and value objects only where rules exist. Always keep the dependency direction, even in the light version.
Mistake: Creating a use case, entity, DTO and mapper for every trivial endpoint.
Follow-up: How do you keep DTO-to-model mapping testable? | How do you handle shared models across features?

### How do you structure a large Flutter codebase for several teams? {advanced}
Short: Feature-first modules, extracted into packages when stable, with enforced dependency rules and a shared design system.
Detail: Start with feature folders and a public API file per feature. Extract features and core libraries (network, storage, design system) into packages in a monorepo so imports are checked by the build. Define ownership with CODEOWNERS, run analysis and tests only for changed packages in CI, and keep a thin app package as the composition root. Control the shared module's growth, version internal packages together, and document architectural decisions so new members can follow the rules.
Mistake: Extracting packages too early, then fighting the overhead before the boundaries are clear.
Follow-up: How do features navigate to each other without importing? | How do you migrate a layer-first app incrementally?
