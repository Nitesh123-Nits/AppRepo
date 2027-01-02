---
name: flutter-architecture
description: "Structures Flutter applications - UI, view model and repository layers, state management with Riverpod or BLoC, async and lifecycle safety, rendering performance, secure storage and testing. Use when creating or reviewing Flutter or Dart code, choosing state management, or fixing jank and setState errors."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Flutter App Architecture

## Purpose

Keep widgets simple and logic testable, so that the app stays smooth and changeable on both platforms.

## Scope

Covers Flutter 3.x apps. Sync and local data are in offline-first-mobile.

## When to use

- Starting or reviewing a Flutter app.
- Widgets contain requests and rules, or scrolling stutters.

## When not to use

- Apps that are mostly one native feature, such as a widget or a watch face.

## Prerequisites

- Dart 3 with sound null safety, and `flutter_lints` or stricter.

## Core principles

- Widgets describe. View models decide. Repositories know where data comes from.
- State flows down, events flow up.
- Build methods run at any time, so they must be cheap and without side effects.

## Mandatory engineering rules

1. Use three layers per feature: view, view model (notifier or cubit), repository. Widgets never call HTTP or a database.
2. Choose one state management approach (Riverpod or BLoC) for the app, and document it.
3. Model screen state as a sealed class, and use an exhaustive `switch` in `build`.
4. Start no work in `build`. Create futures in the view model or in `initState`.
5. After each `await` in a widget, check `context.mounted` before you use `context`.
6. Dispose controllers, focus nodes, animation controllers and subscriptions.
7. Use `const` constructors, and small widget classes instead of methods that return widgets.
8. Use `ListView.builder` for lists, and never `shrinkWrap` inside another scroll view for long ones.
9. Parse large JSON in an isolate with `compute` or `Isolate.run`.
10. Set timeouts on HTTP calls, and map errors to messages that help the user.
11. Store tokens in `flutter_secure_storage`, never in `SharedPreferences`.
12. Take colours, text styles and spacing from the theme, and texts from ARB files.
13. Support text scaling, screen readers through `Semantics`, and both system themes.

## Recommended implementation patterns

- Generated models with `json_serializable` or `freezed`.
- `go_router` for deep links and redirects to login.
- Flavors for development, staging and production.
- Platform channels behind an interface, so that tests can replace them.

## Project structure

```
lib/
├── app/ router.dart, theme.dart
├── features/orders/
│   ├── orders_screen.dart
│   ├── orders_controller.dart
│   └── orders_repository.dart
└── shared/
```

## Naming conventions

- Files in `snake_case`, widgets in `PascalCase`. Screens end in `Screen`.

## Security requirements

- An app can be unpacked. Put no API secrets in it.
- Validate deep link parameters.
- Hide sensitive screens from the app switcher and from screenshots where it matters.

## Performance considerations

- Profile in profile mode on a real, modest phone. Debug mode says nothing about speed.
- Keep each frame below 16 ms (8 ms at 120 Hz). Decode images at display size with `cacheWidth`.

## Testing requirements

- Unit tests for view models with fake repositories.
- Widget tests for loading, error, empty and content.
- Golden tests for key screens, and one integration test for the main journey.

## Anti-patterns

- `setState` in a 600-line screen that also fetches.
- A `FutureBuilder` whose future is created in `build`, which fetches again on each rebuild.
- Global singletons reached from everywhere.
- `Opacity` and `ClipRRect` on many animated items.

## Code examples

- [`examples/orders_screen.dart`](examples/orders_screen.dart): Sealed state, no work in build, and a future that is not recreated.

## Implementation checklist

- [ ] Widgets contain no request, rule or storage code.
- [ ] Everything that is created is disposed.
- [ ] No `context` is used after `await` without a check.
- [ ] Loading, error, empty and content are all shown.
- [ ] The main list scrolls smoothly in profile mode on a modest phone.

## Definition of Done

- Business logic is tested without a device.
- The app works with large text and a screen reader.

## References

- [Flutter: app architecture guide](https://docs.flutter.dev/app-architecture)
- [Flutter: performance best practices](https://docs.flutter.dev/perf/best-practices)
