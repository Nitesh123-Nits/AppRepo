---
id: f-m11
module: f-m11
title: Testing
blurb: Build a test pyramid for Flutter: unit, widget and integration tests, mocking, golden files, coverage, CI pipelines and automated UI tests on real devices.
mins: 45
objectives: Write unit, widget and integration tests and know what each one is for | Replace collaborators with fakes and mocks and verify behaviour | Create and maintain golden tests without flakiness | Run tests with coverage in CI and automate UI tests on devices
prereqs: f-m08
links: Testing Flutter apps | https://docs.flutter.dev/testing/overview ;; Widget testing introduction | https://docs.flutter.dev/cookbook/testing/widget/introduction ;; Integration testing | https://docs.flutter.dev/testing/integration-tests ;; test package | https://pub.dev/packages/test
---
## The test pyramid

Mix test types by cost and confidence:

| Type | Runs on | Speed | Confirms |
|---|---|---|---|
| Unit | Dart VM | milliseconds | Logic in one class or function |
| Widget | Dart VM with a test engine | tens of milliseconds | One widget or screen renders and reacts |
| Integration | Device or emulator | seconds | Real app, real plugins, whole flows |

Write many unit tests, a good number of widget tests, and a few integration tests for critical paths such as sign-in and checkout. This is the same pyramid you use on a Spring Boot service: unit tests, slice tests, then a few end-to-end tests.

Good architecture makes testing easy: logic in view models and repositories with injected dependencies needs no device.

## Unit testing

A unit test checks plain Dart with the `test` package (or `flutter_test`, which includes it). Run with `flutter test`.

```dart
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('Money', () {
    test('adds amounts with the same currency', () {
      expect(const Money(1050, 'INR') + const Money(250, 'INR'), const Money(1300, 'INR'));
    });

    test('rejects mixed currencies', () {
      expect(() => const Money(100, 'INR') + const Money(100, 'USD'), throwsArgumentError);
    });
  });
}
```

Use `group` to organise, `setUp` to build fresh state before each test, and the `expect` matchers (`equals`, `isTrue`, `contains`, `throwsA`, `emitsInOrder` for streams). Follow arrange, act, assert, give tests names that state behaviour ("rejects mixed currencies"), keep each test independent, and avoid real time, randomness and network by injecting a clock or a seed.

```dart
test('view model exposes failure then recovers on retry', () async {
  final repo = FakeTodoRepository()..failNextWith(const NoConnection());
  final vm = TodoViewModel(repo);

  await vm.load();
  expect(vm.failure, isA<NoConnection>());

  await vm.load();
  expect(vm.failure, isNull);
  expect(vm.items, isNotEmpty);
});
```

## Widget testing

A widget test builds a widget in a test environment, with no device, and lets you tap, enter text, and assert on what is shown.

```dart
testWidgets('shows an error with a retry button, and reloads when tapped', (tester) async {
  final repo = FakeTodoRepository()..failNextWith(const NoConnection());

  await tester.pumpWidget(MaterialApp(home: TodoScreen(viewModel: TodoViewModel(repo))));
  await tester.pumpAndSettle();                         // wait for animations and futures

  expect(find.text('Check your connection'), findsOneWidget);

  await tester.tap(find.widgetWithText(FilledButton, 'Retry'));
  await tester.pumpAndSettle();

  expect(find.byType(ListTile), findsWidgets);
});
```

Key tools: `find.text`, `find.byType`, `find.byKey`, `find.bySemanticsLabel`; `tester.tap`, `enterText`, `drag`; `pump` (one frame, optionally with a duration) and `pumpAndSettle` (until no frames are scheduled; it times out on infinite animations). Wrap widgets in `MaterialApp` (and your theme, localisation and providers) as the real app does. Test behaviour users see, not private implementation details, and use semantic finders so tests also check accessibility.

## Mocking

A test double replaces a real collaborator so a test is fast and deterministic. Terms: a **fake** is a working simple implementation (in-memory repository), a **stub** returns canned answers, a **mock** also records calls so you can verify them.

```dart
class FakeTodoRepository implements TodoRepository {
  final _items = <Todo>[const Todo(id: 1, title: 'Write tests')];
  AppFailure? _next;
  void failNextWith(AppFailure f) => _next = f;

  @override
  Future<List<Todo>> all() async {
    final f = _next; _next = null;
    if (f != null) throw f;
    return List.of(_items);
  }
}
```

With `mocktail` (no code generation) or `mockito`, you create mocks and set expectations:

```dart
class MockUserApi extends Mock implements UserApi {}

test('maps the DTO to a domain user', () async {
  final api = MockUserApi();
  when(() => api.fetchMe()).thenAnswer((_) async => const UserDto(id: 7, name: 'Asha'));

  final user = await ApiUserRepository(api).me();

  expect(user.name, 'Asha');
  verify(() => api.fetchMe()).called(1);
});
```

Prefer fakes for repositories you use in many tests, and mocks when the interaction itself is the point. Avoid mocking types you do not own deeply (for example `Dio` internals): wrap them behind your own interface, or use `http_mock_adapter` or `MockClient` at the boundary. Over-mocking makes tests mirror the implementation and break on every refactor.

## Golden testing

A **golden test** renders a widget to an image and compares it pixel by pixel to a stored reference file. It catches unintended visual changes.

```dart
testWidgets('PrimaryButton looks right in light and dark', (tester) async {
  await tester.pumpWidget(
    MaterialApp(theme: ThemeData.light(), home: const Scaffold(body: Center(child: PrimaryButton(label: 'Pay')))),
  );
  await expectLater(find.byType(PrimaryButton), matchesGoldenFile('goldens/primary_button_light.png'));
});
// Create or update references: flutter test --update-goldens
```

Goldens are fragile across platforms because fonts and anti-aliasing differ, so a golden generated on a Mac can fail on Linux CI. Make them stable by generating them on the same platform that CI uses, loading real fonts (the test environment uses a blocky placeholder font by default), pinning the surface size and device pixel ratio, avoiding animations and time, and reviewing every changed image in a pull request. Keep them for design-system components and key screens, not every widget.

## Integration testing

An integration test runs the full app on a device or emulator through the `integration_test` package, so real plugins, navigation and platform behaviour are included.

```dart
// integration_test/login_flow_test.dart
void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('user signs in and sees the home screen', (tester) async {
    app.main();                       // start the real app (with test configuration)
    await tester.pumpAndSettle();

    await tester.enterText(find.byKey(const Key('email')), 'test@example.com');
    await tester.enterText(find.byKey(const Key('password')), 'correct-horse');
    await tester.tap(find.byKey(const Key('signIn')));
    await tester.pumpAndSettle();

    expect(find.text('Welcome'), findsOneWidget);
  });
}
// flutter test integration_test --device-id <id>
```

Point integration tests at a controlled backend or a local stub server and seed known data, never at production. Keep them few, short and stable, and use keys on important widgets. For flows with native dialogs (permissions, system sheets), `integration_test` alone cannot drive the OS UI, so combine it with the platform tools or a cloud device farm.

## Test coverage

Coverage reports which lines ran during tests: `flutter test --coverage` writes `coverage/lcov.info`, which `genhtml` converts to an HTML report or CI tools upload.

```bash
flutter test --coverage
genhtml coverage/lcov.info -o coverage/html   # requires lcov
```

Use coverage to find **untested code**, not to prove quality: a test with no assertions gives 100 percent coverage and zero confidence. Practical policy: a floor on changed lines or on the domain layer (for example 80 percent), exclude generated files (`*.g.dart`, `*.freezed.dart`), and review uncovered branches in error handling, which is where bugs hide. Coverage does not include integration tests unless you collect it from them separately.

## CI testing

Run tests on every pull request so broken code cannot merge. A typical pipeline:

```yaml
# .github/workflows/flutter-tests.yml
name: flutter-tests
on: [pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: subosito/flutter-action@v2
        with:
          channel: stable
          cache: true
      - run: flutter pub get
      - run: dart format --output=none --set-exit-if-changed .
      - run: flutter analyze
      - run: flutter test --coverage
      - uses: actions/upload-artifact@v4
        with:
          name: coverage
          path: coverage/lcov.info
```

Pin the Flutter version for reproducible builds, cache the pub cache, run formatting and static analysis before tests (fast failure), run the integration tests on a schedule or on the main branch since they are slower, and keep the pipeline under about ten minutes. Retrying flaky tests hides problems, so quarantine and fix them. Check the action versions you use, which change over time.

## Automated UI testing

Automated UI tests drive the real app like a user. Options:

- **`integration_test`** (official): Dart code, runs on emulators and devices, shares helpers with widget tests.
- **Cloud device farms** (Firebase Test Lab, AWS Device Farm, BrowserStack): run the same tests on many real devices, useful for OEM-specific bugs. You build the app and test bundle in CI and upload them.
- **Patrol** and similar frameworks add native interaction (permission dialogs, notifications). Check their current documentation for setup.
- **Maestro** and **Appium** use black-box flows and work with any technology.

Principles for stable UI tests: reset app data before each run, use keys or semantic labels rather than text that changes, wait for conditions instead of fixed sleeps, use a deterministic backend, take screenshots on failure, and run them on a small matrix of devices and OS versions. Keep the suite focused on the money paths, because every added UI test increases maintenance and flakiness.

## Summary

Test most of the logic with fast unit tests, verify screens with widget tests, and protect the critical journeys with a few integration tests on real devices. Use fakes by default and mocks when interactions matter, keep golden tests few and reproducible, treat coverage as a map of untested code, and run formatting, analysis and tests in CI on every pull request. Stable UI automation depends on deterministic data, good keys and condition-based waits.

## Knowledge check

### What is the difference between `pump` and `pumpAndSettle` in a widget test?
- `pump` runs the test twice
- `pumpAndSettle` skips animations entirely
- [x] `pump` renders one frame, `pumpAndSettle` keeps pumping until no more frames are scheduled
- They are identical
Why: `pumpAndSettle` waits for animations and pending frames to finish, and will time out if an animation runs forever. `pump` advances by one frame or a given duration.

### Why can a golden test pass locally and fail in CI?
- Golden files are encrypted
- CI cannot run widget tests
- [x] Fonts and rendering differ between operating systems
- Goldens run only on emulators
Why: Text rendering and anti-aliasing differ across platforms. Generate reference images on the platform CI uses and load real fonts to reduce differences.

### Which double is best when you want to check that a method was called exactly once?
- A stub
- A fake with no recording
- [x] A mock that records calls, verified with `verify`
- A real implementation
Why: Mocks record interactions so you can assert them. A stub only returns canned answers.

### What is a sensible way to use coverage numbers?
- Require 100 percent for every file
- Ignore coverage because it is always misleading
- [x] Use them to find untested code and set a reasonable floor for changed or critical code
- Replace code review with coverage
Why: Coverage shows what ran, not whether tests assert anything. It guides attention but does not measure quality.

### What makes UI automation tests stable?
- Fixed sleeps of several seconds
- Running against production data
- [x] A deterministic backend and waiting for conditions, not for time
- Using only text finders that change per release
Why: Flakiness mostly comes from timing and changing data. Seeded data, keys and condition-based waits give repeatable results.

## Exercises

### Test a view model with a fake {easy}
Write a unit test for `TodoViewModel.load()` which asserts that `loading` is false after completion and that `items` has the one element supplied by `FakeTodoRepository`.
Expected: The test passes without a device.
Hint: Construct the view model with the fake and await `load()`.
Solution:
```dart
void main() {
  test('load populates items and clears loading', () async {
    final vm = TodoViewModel(FakeTodoRepository());

    await vm.load();

    expect(vm.loading, isFalse);
    expect(vm.items, hasLength(1));
    expect(vm.items.first.title, 'Write tests');
  });
}
```
Explain: Because the view model receives its repository through the constructor, the test supplies an in-memory fake and runs in milliseconds. Assertions check the visible state, not the internals. Reference code, not executed here.

### Widget test for a form {medium}
Write a widget test for a `LoginForm` that shows "Enter a valid email" when the email is `abc` and the button is tapped, and shows no error for `a@b.com`.
Expected: Both cases pass.
Hint: Use `enterText`, `tap` and `pump`.
Solution:
```dart
void main() {
  Future<void> pumpForm(WidgetTester tester) =>
      tester.pumpWidget(const MaterialApp(home: Scaffold(body: LoginForm())));

  testWidgets('invalid email shows an error', (tester) async {
    await pumpForm(tester);
    await tester.enterText(find.byKey(const Key('email')), 'abc');
    await tester.tap(find.byKey(const Key('signIn')));
    await tester.pump();
    expect(find.text('Enter a valid email'), findsOneWidget);
  });

  testWidgets('valid email shows no error', (tester) async {
    await pumpForm(tester);
    await tester.enterText(find.byKey(const Key('email')), 'a@b.com');
    await tester.tap(find.byKey(const Key('signIn')));
    await tester.pump();
    expect(find.text('Enter a valid email'), findsNothing);
  });
}
```
Explain: The helper builds the widget inside `MaterialApp` as the real app does. `pump` advances one frame so the validation message appears. Using keys keeps the finders stable if the label text changes. Reference code, not executed here.

### Make time deterministic {hard}
A `TrialService` returns `isExpired` based on `DateTime.now()`. Refactor it so a test can set the current time and verify behaviour before, at and after the expiry instant.
Expected: Tests with a fixed clock return false, false and true for the three instants.
Hint: Inject a function that returns the current time.
Solution:
```dart
class TrialService {
  TrialService({required this.startedAt, this.length = const Duration(days: 14), DateTime Function()? now})
      : _now = now ?? DateTime.now;

  final DateTime startedAt;
  final Duration length;
  final DateTime Function() _now;

  bool get isExpired => !_now().isBefore(startedAt.add(length));
}

void main() {
  final start = DateTime.utc(2026, 1, 1);
  TrialService at(DateTime t) => TrialService(startedAt: start, now: () => t);

  test('expiry boundaries', () {
    expect(at(DateTime.utc(2026, 1, 14)).isExpired, isFalse);
    expect(at(DateTime.utc(2026, 1, 15) .subtract(const Duration(milliseconds: 1))).isExpired, isFalse);
    expect(at(DateTime.utc(2026, 1, 15)).isExpired, isTrue);
  });
}
```
Explain: Injecting the clock removes the hidden dependency on real time, so the boundary can be tested exactly. The comparison treats the expiry instant itself as expired, which the test documents. Reference code, not executed here.

## Interview

### What kinds of tests do you write for a Flutter app, and in what proportion? {beginner}
Short: Many unit tests, a fair number of widget tests, and a few integration tests for critical flows.
Detail: Unit tests cover view models, repositories, validators and mappers and run in milliseconds. Widget tests check that screens render states (loading, data, error) and respond to input. Integration tests run on devices to check real navigation, plugins and backend contracts. Goldens protect design-system components. Keeping the pyramid wide at the bottom keeps the suite fast and failures easy to locate.
Mistake: Relying only on slow end-to-end tests, or only on mocks that never exercise real behaviour.
Follow-up: What do you test in a view model? | How do you test navigation?

### How do you decide between a fake and a mock? {intermediate}
Short: Use fakes for behaviour you reuse, and mocks when the interaction itself is what you verify.
Detail: A fake is a small working implementation, such as an in-memory repository. It lets tests assert on outcomes rather than calls, and it survives refactoring. A mock records calls and is useful for confirming side effects, such as "analytics was logged once". Too many mocks couple tests to implementation. Wrapping third-party libraries behind your own interfaces makes both easy.
Mistake: Mocking everything including value objects, so tests only check that mocks were called.
Follow-up: How do you test code using Dio? | When is a real database better than a fake?

### How would you set up reliable CI for a large Flutter project? {advanced}
Short: Pin versions, cache dependencies, fail fast with format and analysis, run tests with coverage, and schedule slower device tests.
Detail: Every pull request runs format check, `flutter analyze`, unit and widget tests with coverage, and golden tests on a fixed platform. Integration tests run on merges or nightly on emulators or a device farm, with screenshots and logs saved as artifacts. In a monorepo, run only affected packages. Track flaky tests, quarantine them with a ticket, and fail the build when coverage on changed lines drops below the agreed threshold. Keep the pipeline fast so developers do not bypass it.
Mistake: Auto-retrying failing tests until they pass.
Follow-up: How do you test on multiple OS versions? | How do you keep golden tests from blocking every PR?
