---
id: f-m02
module: f-m02
title: Dart Programming Fundamentals
blurb: The Dart 3 language end to end: types, null safety, classes, mixins, records and patterns, and the asynchronous model that Flutter is built on.
mins: 60
objectives: Write idiomatic Dart with variables, collections, functions and control flow | Use sound null safety without reaching for the bang operator | Model data with classes, mixins, enums, sealed hierarchies, records and patterns | Explain the event loop and choose correctly between Future, Stream and isolates
prereqs: f-m01
links: A tour of the Dart language | https://dart.dev/language ;; Null safety | https://dart.dev/null-safety ;; Asynchronous programming | https://dart.dev/language/async ;; Patterns | https://dart.dev/language/patterns
---
## Variables and constants

Dart is statically typed with type inference. `var` lets the compiler infer the type once; the variable can never change type afterwards.

```dart
var name = 'Asha';        // inferred String
final created = DateTime.now(); // assigned once, at runtime
const maxRetries = 3;     // compile-time constant
late final String token;  // assigned later, exactly once
```

- `final` means "assigned once". The value may be computed at runtime.
- `const` means "known at compile time" and the object is canonicalised: two equal `const` values are the same instance. Flutter relies on this heavily, because a `const` widget is never rebuilt.
- `late` defers initialisation. It trades a compile-time guarantee for a runtime check, so use it sparingly.

> [!NOTE] Coming from Java: `final` is similar, but Dart has no `static final` boilerplate (`static const` does it), and generics are reified, so `List<int>` and `List<String>` are different types at runtime.

## Data types

The core types are `int`, `double`, `num` (their common parent), `String`, `bool`, and the collections. Everything is an object, and `null` is the only value of the type `Null`.

```dart
int count = 42;
double price = 19.99;
num either = 3;           // int or double
String greeting = 'Hello, $name! Total: ${count * price}';
bool ready = count > 10;
```

String interpolation uses `$name` or `${expression}`. Triple quotes make multi-line strings and a leading `r` makes a raw string. `dynamic` turns off static checking and `Object?` is the safe "anything" type; prefer `Object?` and a type check over `dynamic`. On the web an `int` is a JavaScript number, so integers beyond 2^53 lose precision there, which rarely matters but is worth knowing for IDs.

## Operators

Arithmetic is the usual `+ - * /` plus `~/` for integer division and `%` for the remainder. Dart adds several operators that remove a lot of boilerplate:

| Operator | Meaning |
|---|---|
| `a ?? b` | `a` if it is not null, otherwise `b` |
| `a ??= b` | assign `b` only when `a` is null |
| `a?.method()` | call only if `a` is not null, else the result is null |
| `a..b()..c()` | cascade: call several things on the same object |
| `x is T`, `x is! T`, `x as T` | type test and cast |
| `...list`, `...?list` | spread, and null-aware spread |

```dart
final city = user?.address?.city ?? 'Unknown';
final sb = StringBuffer()..write('a')..write('b');
```

## Conditional statements

`if`/`else` works as in Java. Dart 3 added **switch expressions** and pattern matching, which are exhaustive: the compiler tells you when you forgot a case.

```dart
String label(int code) => switch (code) {
  200 => 'OK',
  404 => 'Not found',
  >= 500 && < 600 => 'Server error',
  _ => 'Other',
};
```

The ternary `cond ? a : b` and `if (x case Pattern ...)` are also available, and collection literals accept `if` and `for` directly (see collections below).

## Loops

```dart
for (var i = 0; i < 3; i++) { print(i); }
for (final item in ['a', 'b']) { print(item); }
var n = 0;
while (n < 3) { n++; }
do { n--; } while (n > 0);
```

`break` and `continue` work as usual, with labels for nested loops. Prefer `for (final x in list)` or the iterable methods (`map`, `where`) over index loops.

## Functions

Functions are first-class objects. Arrow syntax `=>` is shorthand for a single `return`.

```dart
int square(int x) => x * x;

String greet(String name, {String greeting = 'Hello', required int times}) =>
    List.filled(times, '$greeting, $name').join('\n');

void log(String msg, [String? tag]) => print('${tag ?? 'app'}: $msg');
```

## Optional and named parameters

- **Positional optional** parameters go in `[ ]` and need a default or a nullable type.
- **Named** parameters go in `{ }`, are optional unless marked `required`, and are what Flutter widgets use everywhere. Named parameters make call sites self-documenting.
- A function that takes a function is called a higher-order function, and a closure captures the variables around where it was created.

```dart
int Function() makeCounter() {
  var count = 0;
  return () => ++count; // closes over count
}
```

## Lists, Sets, and Maps

```dart
final list = <int>[1, 2, 3];
final set = <String>{'a', 'b', 'a'};          // {a, b}
final map = <String, int>{'one': 1, 'two': 2};

final all = [0, ...list, if (list.isNotEmpty) 99, for (final x in list) x * 2];
final lengths = {for (final s in set) s: s.length};
```

Lists keep order and allow duplicates; sets keep unique elements; maps hold key/value pairs. Collection literals can contain `if`, `for` and spread, which is how Flutter builds child lists conditionally. `List.unmodifiable` and `const [1, 2]` give immutable lists.

## Null safety

Dart's null safety is **sound**: a type without `?` can never hold null, and the compiler proves it. That removes a whole class of runtime crashes, and the compiler can use the guarantee to optimise.

```dart
String name = 'x';        // cannot be null
String? maybe = null;     // can be null

int length(String? s) {
  if (s == null) return 0;
  return s.length;        // promoted to String inside this branch
}
```

Tools: `?.` (safe call), `??` (default), `??=`, `!` (assert non-null, throws at runtime if wrong) and `late`. Flow analysis promotes a nullable local variable after a null check, but not a mutable field, because another call could change it in between. Copy a field into a local `final` first. The `!` operator is a code smell outside tests and genuinely certain cases.

## Classes and objects

```dart
class Account {
  final String id;
  double _balance;                 // private to the library
  Account(this.id, [this._balance = 0]);

  double get balance => _balance;
  void deposit(double amount) {
    if (amount <= 0) throw ArgumentError.value(amount, 'amount', 'must be positive');
    _balance += amount;
  }
}
```

Every class is also an implicit interface. Properties are accessed with dot syntax, and `get`/`set` let you add logic later without changing callers. There is no `new` required.

## Constructors

Dart has several kinds, and Flutter code uses all of them:

```dart
class Point {
  final double x, y;
  const Point(this.x, this.y);                     // generative, const
  const Point.origin() : x = 0, y = 0;             // named, with initializer list
  Point.fromJson(Map<String, dynamic> j) : x = j['x'] as double, y = j['y'] as double;
  factory Point.cached(double x, double y) => _cache.putIfAbsent('$x,$y', () => Point(x, y));
  static final _cache = <String, Point>{};
}
```

Initializer lists run before the constructor body and are the only place to set `final` fields that need computation. A `factory` constructor may return an existing instance or a subtype. A redirecting constructor delegates with `: this(...)`.

## Inheritance

```dart
class Animal {
  void speak() => print('...');
}
class Dog extends Animal {
  @override
  void speak() => print('Woof');
}
```

A class has one superclass (`extends`), calls the parent with `super`, and marks overrides with `@override`. Prefer composition and mixins over deep hierarchies.

## Abstract classes

An `abstract` class cannot be instantiated and may declare members without bodies that subclasses must implement. Dart 3 added class modifiers that say how a class can be used outside its library: `interface`, `base`, `final`, `sealed` and `mixin class`.

```dart
abstract interface class Repository<T> {
  Future<T?> find(String id);
  Future<void> save(T item);
}
```

## Interfaces and mixins

There is no `interface` keyword requirement: any class can be implemented with `implements`, which forces you to provide every member. A **mixin** shares behaviour without inheritance, and a class can use several.

```dart
mixin Logging {
  void log(String m) => print('[$runtimeType] $m');
}
class Service with Logging {
  void run() => log('running');
}
```

Use `mixin Foo on Bar` to restrict a mixin to subclasses of `Bar`.

## Encapsulation

Dart's privacy is per library (usually a file), not per class: a name starting with an underscore is private to its library. Hide mutable state behind getters and methods, expose immutable views (`List.unmodifiable`), and keep fields `final` wherever you can. This is the same discipline as `private` fields in Java, with a different boundary.

## Polymorphism

Callers depend on a supertype or interface and each implementation supplies its own behaviour. Dart 3's **sealed classes** make the set of subtypes closed, so a `switch` over them is checked for exhaustiveness.

```dart
sealed class Shape {}
class Circle extends Shape { final double r; Circle(this.r); }
class Square extends Shape { final double side; Square(this.side); }

double area(Shape s) => switch (s) {
  Circle(:final r) => 3.14159 * r * r,
  Square(:final side) => side * side,
};
```

Add a `Triangle` subclass and `area` stops compiling until you handle it. That is the safety net you want in state and result types.

## Extensions

Extensions add methods to a type you do not own, without subclassing:

```dart
extension StringX on String {
  String get capitalized => isEmpty ? this : this[0].toUpperCase() + substring(1);
}
// 'dart'.capitalized == 'Dart'
```

They are resolved statically, so they cannot override existing members, and they are ideal for small helpers on `BuildContext`, `DateTime` and collections.

## Generics

Generics give type-safe containers and functions. Unlike Java, Dart keeps type arguments at runtime (reified generics).

```dart
T firstOr<T>(List<T> items, T fallback) => items.isEmpty ? fallback : items.first;

class Cache<K, V extends Object> {
  final _data = <K, V>{};
  V? get(K key) => _data[key];
  void put(K key, V value) => _data[key] = value;
}
```

Bound a type parameter with `extends` when you need members of it, such as `T extends Comparable<T>`.

## Exception handling

```dart
final items = ['a', 'b', 'c'];
try {
  final n = int.parse(input);
  print(items[n]);
} on FormatException catch (e) {
  print('Not a number: ${e.message}');
} on RangeError catch (e) {
  print('No item at that index: ${e.message}');
} catch (e, stack) {
  print('Unexpected: $e\n$stack');
  rethrow;
} finally {
  print('always runs');
}
```

Dart has no checked exceptions. `Exception` types describe conditions a program can handle; `Error` types (`StateError`, `AssertionError`, `RangeError`) signal bugs and are usually not caught. Throw a specific type, catch the narrowest `on` clause you can handle, and keep the stack trace when you rethrow.

## Enums

Enhanced enums can carry fields and methods and implement interfaces:

```dart
enum Plan {
  free(0), pro(499), team(1999);
  const Plan(this.monthlyInr);
  final int monthlyInr;
  bool get isPaid => monthlyInr > 0;
}
```

`switch` over an enum must be exhaustive, so adding a value flags every place to update.

## Records and patterns

A **record** is an anonymous, immutable, structurally typed bundle of values, handy for returning several values without a class.

```dart
(String name, int age) person = ('Asha', 31);
({int min, int max}) range(List<int> xs) => (min: xs.reduce((a, b) => a < b ? a : b), max: xs.reduce((a, b) => a > b ? a : b));

final (name, age) = person;                  // destructuring
final (:min, :max) = range([4, 9, 2]);
if (json case {'id': int id, 'tags': List tags}) { print('$id $tags'); }
```

**Patterns** match and destructure values in `switch`, `if-case` and variable declarations. They check shape and types at once, which makes JSON handling and result types far shorter than casts.

## Functional programming concepts

Dart is multi-paradigm and supports a functional style where it helps: pure functions, immutability (`final`, `const`, unmodifiable collections), higher-order functions and iterable pipelines.

```dart
final total = orders
    .where((o) => o.paid)
    .map((o) => o.amount)
    .fold<double>(0, (sum, a) => sum + a);
```

Iterable methods are lazy until you call `toList()`, `fold` or iterate. Keep functions free of hidden state so they are easy to test, and keep side effects at the edges.

## Asynchronous programming

Dart runs your code on one thread per isolate with an **event loop**. When it hits `await`, the function suspends and the loop keeps running other work, such as drawing frames. The loop drains the microtask queue first, then takes one event (timer, I/O, tap) at a time. Nothing is preempted: a long synchronous loop blocks the UI, so slow work must either be asynchronous I/O or move to another isolate.

## Future and Stream

A `Future<T>` is a single value that arrives later (or an error). A `Stream<T>` is a sequence of values over time.

```dart
Future<String> fetchName() async {
  await Future.delayed(const Duration(milliseconds: 300));
  return 'Asha';
}

Stream<int> countdown(int from) async* {
  for (var i = from; i >= 0; i--) {
    await Future.delayed(const Duration(seconds: 1));
    yield i;
  }
}
```

Streams come in two kinds: single-subscription (one listener, the default) and broadcast (many listeners, `asBroadcastStream()`). A `StreamController` lets you push events in. Always cancel subscriptions you create, or you leak.

## async and await

`async` marks a function that returns a `Future`; `await` unwraps one, and `await for` consumes a stream. Errors travel through `try/catch` exactly like synchronous code.

```dart
Future<void> load() async {
  try {
    final name = await fetchName().timeout(const Duration(seconds: 2));
    await for (final n in countdown(3)) { print('$name $n'); }
  } on TimeoutException {
    print('too slow');
  }
}
```

Start independent futures together and await them together with `Future.wait([a(), b()])`, instead of awaiting one after the other. Never leave a Future un-awaited by accident: the lint `unawaited_futures` catches it.

## Isolates

An **isolate** is an independent worker with its own memory and event loop. Isolates share no mutable state; they communicate by passing messages, which removes data races by construction. Use one for CPU-heavy work such as parsing a large JSON file, image processing or encryption.

```dart
import 'dart:convert';
import 'dart:isolate';

Future<List<dynamic>> parseBig(String raw) => Isolate.run(() => jsonDecode(raw) as List<dynamic>);
```

`Isolate.run` starts a short-lived isolate, runs the function, and returns the result as a `Future`. Flutter's `compute()` wraps the same idea. Plain `async` is for waiting on I/O; isolates are for burning CPU. On the web, isolates are not available, so heavy work needs a different strategy there.

## Summary

Dart is a statically typed, null-safe, single-threaded-per-isolate language with first-class functions. `final`/`const` and sound null safety make state predictable, classes combine with mixins, interfaces and sealed hierarchies for polymorphism, and records plus patterns remove most boilerplate when handling data. Asynchrony is built on the event loop: `Future` for one result, `Stream` for many, `async`/`await` for readability, and isolates when the work is CPU-bound rather than I/O-bound.

## Knowledge check

### What is the difference between `final` and `const`?
- `final` is for classes and `const` is for variables
- `const` can be reassigned once, `final` cannot
- [x] `final` is assigned once at runtime, `const` must be known at compile time
- They are identical, `const` is only a style choice
Why: A `final` value can be computed when the program runs, while a `const` value is fixed at compile time and canonicalised. Flutter uses `const` widgets so they are never rebuilt.

### Given `String? s`, which expression safely gives the length, or 0 when `s` is null?
- `s.length`
- `s!.length`
- [x] `s?.length ?? 0`
- `s ?? length`
Why: `?.` short-circuits to null, and `??` supplies the default. `s.length` does not compile for a nullable type, and `s!.length` throws when `s` is null.

### Why can a sealed class make a `switch` safer?
- It makes the class run faster
- It forbids the class from having fields
- [x] The compiler knows every subtype, so it reports a missing case as an error
- It makes the class immutable
Why: A sealed hierarchy is closed within its library, so exhaustiveness checking works. Adding a subtype makes every incomplete `switch` fail to compile.

### Which statement about isolates is correct?
- Isolates share memory and need locks
- [x] Isolates have separate memory and communicate by message passing
- Isolates are only used on the web
- Every `async` function runs in its own isolate
Why: Isolates share no mutable state, so there are no data races. `async` code stays on the same isolate and just yields to the event loop while waiting.

### You must call two independent APIs and need both results. What is the best approach?
- Await the first, then await the second
- Run each in an isolate
- [x] Start both and await them together with `Future.wait`
- Use `late` variables
Why: The calls are independent, so starting both and awaiting together takes roughly the time of the slower one instead of the sum.

## Exercises

### Group words by length {easy}
Write `Map<int, List<String>> groupByLength(List<String> words)` that returns the words grouped by their length, preserving the input order inside each group.
Input: `['dart', 'is', 'fun', 'and', 'fast']`
Expected: `{4: [dart, fast], 2: [is], 3: [fun, and]}`
Complexity: Time O(n), space O(n) for n words.
Hint: A map lookup that creates the list when missing is what you need.
Hint: `putIfAbsent` returns the existing value or inserts one.
Solution:
```dart
Map<int, List<String>> groupByLength(List<String> words) {
  final groups = <int, List<String>>{};
  for (final w in words) {
    groups.putIfAbsent(w.length, () => []).add(w);
  }
  return groups;
}
```
Explain: `putIfAbsent` creates an empty list the first time a length is seen and returns it, so `add` always has a list to append to. Dart's map literal keeps insertion order, so the groups appear in order of first occurrence. Reference code, not executed here.

### Parse a coordinate safely with records {medium}
Write `(double, double)? parseCoord(String input)` that accepts text like `"12.5,77.6"` and returns a record, or `null` if the text is malformed. Do not throw.
Input: `"12.5,77.6"` and `"abc"`
Expected: `(12.5, 77.6)` and `null`
Hint: `double.tryParse` returns null instead of throwing.
Hint: Split on the comma and check that you got exactly two parts.
Solution:
```dart
(double, double)? parseCoord(String input) {
  final parts = input.split(',');
  if (parts.length != 2) return null;
  final lat = double.tryParse(parts[0].trim());
  final lng = double.tryParse(parts[1].trim());
  if (lat == null || lng == null) return null;
  return (lat, lng);
}
```
Explain: Returning a nullable record models "may fail" in the type, so callers must handle it, with a pattern such as `if (parseCoord(s) case (final lat, final lng)) { ... }`. Using `tryParse` avoids exceptions for ordinary bad input. Reference code, not executed here.

### Time two requests with Future.wait {medium}
You have `Future<int> a()` and `Future<int> b()` that each take about one second. Write `Future<int> sum()` that returns `a + b` in about one second, not two.
Expected: The total elapsed time is close to one second.
Hint: Create both futures before you await either.
Solution:
```dart
Future<int> sum() async {
  final results = await Future.wait([a(), b()]);
  return results[0] + results[1];
}
```
Explain: Both calls start immediately, so they overlap. `Future.wait` completes when all finish and fails fast if one throws. Writing `await a() + await b()` would run them one after the other. Reference code, not executed here.

## Interview

### What is the difference between `var`, `final` and `const`? {beginner}
Short: `var` is a mutable variable with an inferred type, `final` is assigned once at runtime, and `const` is a compile-time constant.
Detail: `var` infers a type but allows reassignment. `final` allows exactly one assignment and can hold the result of a runtime computation, such as `DateTime.now()`. `const` requires a value known at compile time, is deeply immutable, and identical `const` values are the same object. In Flutter, a `const` widget constructor lets the framework skip rebuilding that subtree, which is a practical performance win, not just a style rule.
Mistake: Declaring everything `var`, or using `const` on a value that depends on runtime data, which fails to compile.
Follow-up: What does `late final` do? | Can a `const` list be modified?

### Explain Dart's event loop. When would you use an isolate instead of `async`? {intermediate}
Short: `async` yields to the event loop while waiting on I/O; an isolate runs CPU-heavy work on another thread with its own memory.
Detail: Each isolate runs a single thread that drains the microtask queue and then processes events from the event queue one at a time. `await` suspends the current function and lets the loop continue, so waiting for a network response does not block the UI. But a loop that burns CPU for 200 ms blocks everything, including frame rendering, because nothing preempts it. Use `Isolate.run` for parsing a huge payload, image work or encryption. Isolates exchange data by copying messages, so passing huge objects has a cost; transferable typed data can avoid some of it.
Mistake: Wrapping blocking CPU work in `async`, which does not move it off the main thread.
Follow-up: Why do isolates avoid data races? | What replaces isolates on the web?

### How do records and patterns improve Dart code? {advanced}
Short: Records return several values without a class, and patterns destructure and type-check them in one step, with exhaustiveness checking.
Detail: A record such as `(int, String)` is structural, immutable and has value equality, so it suits small, local bundles of data. Patterns appear in `switch` expressions, `if-case` and declarations, and they can match on shape (maps, lists, objects) and bind variables at the same time. Combined with sealed classes, a `switch` over a result type is checked by the compiler: if you add a new case, every unhandled switch becomes an error. Use a named class when the data has identity, behaviour or crosses an API boundary.
Mistake: Returning long, positional records for public APIs, where a named class documents intent better.
Follow-up: When would you prefer a class over a record? | What does exhaustiveness checking protect against?
