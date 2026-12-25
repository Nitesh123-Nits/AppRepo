---
id: sw-m01
module: sw-m01
title: Swift Fundamentals
blurb: The Swift language for a Java developer: types, optionals, value semantics, enums with payloads, protocols, generics, error handling and ARC basics.
mins: 60
objectives: Declare values with let and var, rely on type inference and use optionals safely | Model data with structs, enums with associated values and classes and pick between them | Use closures, protocols, extensions and generics to write reusable code | Handle errors with throws and explain how ARC manages class instances
prereqs:
links: The Swift Programming Language | https://docs.swift.org/swift-book/ ;; Swift.org getting started | https://www.swift.org/getting-started/ ;; Xcode | https://developer.apple.com/xcode/
---
## Introduction to Swift

Swift is Apple's statically typed, compiled language for iOS, macOS, watchOS, tvOS and visionOS, and it also runs on Linux, Windows and server code (the Vapor framework, for instance). Coming from Java, the big differences are:

| Java | Swift |
|---|---|
| Reference types by default (classes) | **Value types by default** (structs, enums) |
| `null` anywhere for references | **Optionals** make absence part of the type |
| Checked and unchecked exceptions | Errors are values: `throws`, `try`, `do/catch` |
| Garbage collector | **ARC**: deterministic reference counting |
| Interfaces | **Protocols**, which can also have default implementations and apply to structs and enums |
| `switch` on constants | Exhaustive `switch` with pattern matching |

Swift favours immutability, type safety and expressive, compact code, and the compiler enforces many rules (exhaustive switches, initialised properties) that Java checks at runtime or not at all.

## Swift installation and Xcode

On a Mac, install **Xcode** from the App Store or the Apple developer downloads; it includes the Swift compiler, the iOS Simulator, Interface tooling, Instruments and the debugger. Command-line tools are installed with `xcode-select --install`. The open-source toolchain from swift.org is available for macOS, Linux and Windows for non-UI work (command-line tools, server code, Swift Package Manager).

Practical workflow:

- Create an **App** project (SwiftUI interface) or a **Swift Package** for libraries.
- Use the **Simulator** for quick iteration and a physical device for sensors, performance and push notifications. Running on a device needs a signing team (a free Apple ID works for personal testing; distribution needs the paid Apple Developer Program).
- **Swift Package Manager** (SPM) is built in for dependencies, and `Package.swift` is the manifest.
- **Playgrounds** and previews give quick feedback; the real truth is a build on a device.

Check the minimum Xcode version required for the current App Store submissions in Apple's documentation, because it changes yearly.

## Variables and constants

```swift
let maxRetries = 3          // constant: cannot be reassigned (prefer let)
var attempts = 0            // variable
attempts += 1

let name: String            // declared now, assigned once later
name = "Asha"
```

`let` is like `final` in Java but applies to everything: a `let` struct is wholly immutable, while a `let` reference to a class instance only prevents reassigning the reference. The compiler warns when a `var` is never mutated. Use `let` by default.

## Data types

The common types are `Int` (platform word size, 64-bit on current devices), `Double`, `Float`, `Bool`, `String`, `Character`, plus the collection types. All of them are **structs**, not primitives, and have methods.

```swift
let price: Double = 499.5
let count = 3                      // Int
let total = price * Double(count)  // no implicit numeric conversion
let label = "Total: \(total)"      // string interpolation
let big = 1_000_000                // underscores for readability
```

Swift does not convert numeric types implicitly, so `Double(count)` is required. Strings are Unicode-correct: `"héllo".count` counts characters (grapheme clusters), and you index with `String.Index`, not integers.

## Type inference

The compiler infers types from initial values, so annotations are optional.

```swift
let city = "Pune"                  // String
let ratio = 0.75                   // Double
let ids = [1, 2, 3]                // [Int]
let empty: [String] = []           // annotation needed when nothing to infer from
let timeout: TimeInterval = 30     // annotate to choose a specific type
```

Inference does not weaken type safety; the type is fixed at compile time. Annotate public API signatures and when a literal could be several types.

## Optionals

An **optional** `T?` is an enum with two cases: `.some(value)` and `.none` (nil). A non-optional can never be nil, so a whole class of null pointer bugs disappears.

```swift
var middleName: String? = nil
let length = middleName?.count          // optional chaining: Int?
let shown = middleName ?? "n/a"         // nil-coalescing default
let forced = middleName!                // force unwrap: crashes if nil, avoid
```

Java's `Optional<T>` is a library convention you can ignore; Swift's optionals are enforced by the type system everywhere. Avoid `!` except for genuine invariants (and prefer a clear `guard` or a thrown error).

## Optional binding

`if let` and `guard let` unwrap safely.

```swift
func greet(_ user: User?) -> String {
    guard let user else { return "Hello, guest" }        // early exit, user is non-optional below
    if let nickname = user.nickname { return "Hi \(nickname)" }
    return "Hello, \(user.name)"
}
```

`guard` keeps the happy path unindented and makes the failure exit explicit; the compiler forces the `else` branch to leave the scope (`return`, `throw`, `continue`). The shorthand `if let x { }` (without `= x`) is available in modern Swift.

## Control flow

```swift
for i in 0..<5 { print(i) }                 // half-open range
for (index, item) in items.enumerated() { }
while queue.isEmpty == false { }

switch response.statusCode {
case 200..<300: print("ok")
case 404: print("not found")
case let code where code >= 500: print("server \(code)")
default: print("other")
}
```

`switch` must be **exhaustive**, does not fall through, can match ranges, tuples, enum cases and conditions with `where`. `if` and `switch` can be used as expressions that produce a value in current Swift versions.

## Functions

```swift
func total(of prices: [Double], taxRate rate: Double = 0.18) -> Double {
    prices.reduce(0, +) * (1 + rate)
}
let t = total(of: [100, 250], taxRate: 0.05)
```

Parameters have an **external argument label** (`of`, `taxRate`) and an internal name (`prices`, `rate`), which makes call sites read like sentences. Use `_` to omit a label. Functions support default values, variadic parameters (`Int...`), `inout`, and returning tuples. A single-expression body returns implicitly. Functions are first-class values.

## Closures

A closure is an anonymous function that captures variables from its context, like a Java lambda but able to mutate captured `var`s.

```swift
let names = ["Zoya", "Asha", "Ravi"]
let sorted = names.sorted { $0 < $1 }                 // trailing closure, shorthand argument
let lengths = names.map { $0.count }
let adults = people.filter { $0.age >= 18 }.map(\.name)   // key path as a function

func makeCounter() -> () -> Int {
    var count = 0
    return { count += 1; return count }               // captures count by reference
}
```

Closures that outlive the function call are marked `@escaping`. Capturing `self` strongly in an escaping closure stored on `self` creates a retain cycle (see Memory management fundamentals).

## Arrays

```swift
var scores = [90, 72, 85]
scores.append(60)
scores.remove(at: 1)
let top = scores.max()                   // Int?
let slice = scores[0..<2]                // ArraySlice, shares storage
let doubled = scores.map { $0 * 2 }
```

Arrays are **value types with copy-on-write**: assigning an array to another variable semantically copies it, but storage is shared until one is mutated. Out-of-range indexing crashes, so check `indices` or use `first`, `last` and `isEmpty`.

## Dictionaries

```swift
var stock: [String: Int] = ["apple": 10, "pear": 4]
stock["apple", default: 0] += 5          // default avoids optional handling
stock["mango"] = 7
if let pears = stock["pear"] { print(pears) }
for (name, qty) in stock.sorted(by: { $0.key < $1.key }) { print(name, qty) }
```

Lookup returns an optional because the key may be missing. Iteration order is **not defined**, unlike `LinkedHashMap`, so sort when you need order. Keys must be `Hashable`.

## Sets

```swift
let a: Set = [1, 2, 3, 4]
let b: Set = [3, 4, 5]
a.intersection(b)     // {3, 4}
a.union(b)            // {1, 2, 3, 4, 5}
a.subtracting(b)      // {1, 2}
a.contains(3)         // O(1) average
```

Elements must be `Hashable`. Use sets for uniqueness and fast membership checks.

## Tuples

Tuples group a fixed number of values, optionally named, and are handy for returning several values from a function.

```swift
func minMax(_ xs: [Int]) -> (min: Int, max: Int)? {
    guard var lo = xs.first else { return nil }
    var hi = lo
    for x in xs.dropFirst() { lo = Swift.min(lo, x); hi = Swift.max(hi, x) }
    return (lo, hi)
}
if let r = minMax([3, 9, 1]) { print(r.min, r.max) }
```

Tuples are for local, short-lived groupings. For data that crosses API boundaries, use a named struct.

## Enums

Swift enums are algebraic data types: each case can carry **associated values** and enums can have methods and computed properties.

```swift
enum PaymentResult {
    case success(transactionID: String)
    case declined(reason: String)
    case pending
}

func message(for r: PaymentResult) -> String {
    switch r {
    case .success(let id): return "Paid (\(id))"
    case .declined(let reason): return "Declined: \(reason)"
    case .pending: return "Processing"
    }
}
```

Compare with a Java `sealed interface` and records: the compiler ensures you handle every case. Enums can have raw values (`enum Status: String`) and conform to protocols.

## Structs

Structs are **value types**: assignment copies, there is no shared mutable identity, and they are the default choice for models.

```swift
struct Money: Equatable {
    var amount: Int            // minor units
    let currency: String
    func adding(_ other: Money) -> Money { Money(amount: amount + other.amount, currency: currency) }
}
var a = Money(amount: 100, currency: "INR")
var b = a
b.amount = 500                 // a is unchanged
```

You get a **memberwise initialiser** for free, and `Equatable`, `Hashable` and `Codable` can be synthesised. Methods that modify a struct are marked `mutating`.

## Classes

Classes are **reference types** with identity, inheritance and deinitialisers. Use them when you need shared mutable state, identity, inheritance from framework classes, or Objective-C interop.

```swift
final class Session {
    let id: UUID
    private(set) var token: String
    init(token: String) { self.id = UUID(); self.token = token }
    func refresh(_ new: String) { token = new }
    deinit { print("session \(id) released") }
}
```

Mark classes `final` unless designed for subclassing. Guideline: **struct by default, class when you need identity or reference semantics.** SwiftUI's views are structs; observable models are classes.

## Properties

```swift
struct Rectangle {
    var width: Double
    var height: Double
    var area: Double { width * height }                       // computed
    var label = "rect" { didSet { print("label changed") } }  // observer
    lazy var description: String = "\(width)x\(height)"       // lazy (var only)
    static let unit = Rectangle(width: 1, height: 1)          // type property
}
```

Stored properties hold data, computed properties calculate it (no storage), observers `willSet` and `didSet` react to changes, `lazy` defers initialisation, and `static` properties belong to the type. Property wrappers (`@State`, `@Published`) are covered later.

## Methods

Instance methods act on a value; **type methods** (`static func`, or `class func` for overridable) act on the type. In value types, methods that change `self` must be `mutating`.

```swift
struct Counter {
    private(set) var value = 0
    mutating func increment(by step: Int = 1) { value += step }
    static func zero() -> Counter { Counter() }
}
```

Unlike Java, there is no implicit `this`; you use `self` only when needed to disambiguate or inside escaping closures.

## Initializers

Initialisers must leave every stored property set before use. Structs get a memberwise one; classes need explicit designated initialisers, with **convenience** initialisers delegating to them.

```swift
struct User {
    let id: UUID
    var name: String
    init?(name: String) {                     // failable initialiser
        guard !name.trimmingCharacters(in: .whitespaces).isEmpty else { return nil }
        self.id = UUID()
        self.name = name
    }
}
```

In class hierarchies, a subclass initialiser sets its own properties first, then calls `super.init`. Failable initialisers (`init?`) return an optional, and throwing initialisers (`init throws`) report errors.

## Access control

Levels from most to least visible: `open` (subclassable outside the module), `public`, `internal` (the default, visible within the module), `fileprivate`, `private`. `private(set)` makes a property readable but only settable inside.

```swift
public struct Account {
    public private(set) var balance: Int
    public init(balance: Int) { self.balance = balance }
}
```

The unit is the **module** (a framework or package target), not the Java package. Prefer the narrowest level, and expose small public APIs from packages.

## Protocols

A protocol defines requirements that classes, structs and enums can adopt, similar to a Java interface, but with value-type support and default implementations through extensions.

```swift
protocol PriceProviding {
    func price(for sku: String) async throws -> Money
}

struct RemotePriceProvider: PriceProviding {
    func price(for sku: String) async throws -> Money { /* network */ Money(amount: 100, currency: "INR") }
}
struct FakePriceProvider: PriceProviding {
    func price(for sku: String) async throws -> Money { Money(amount: 1, currency: "INR") }
}
```

Protocols are the backbone of dependency injection and testing on iOS: depend on the protocol, inject the real or fake implementation. Common standard protocols: `Equatable`, `Hashable`, `Comparable`, `Codable`, `Identifiable`, `Sendable`.

## Extensions

Extensions add methods, computed properties, initialisers and protocol conformances to existing types, including types you do not own.

```swift
extension String {
    var isValidEmail: Bool { contains("@") && contains(".") }      // simplistic example
}

protocol Describable { var summary: String { get } }
extension Describable { func printSummary() { print(summary) } }   // default implementation
extension Money: Describable { var summary: String { "\(amount) \(currency)" } }
```

Extensions cannot add stored properties. Use them to organise code (one extension per protocol conformance) and to provide default behaviour.

## Generics

```swift
func firstMatch<T>(in items: [T], where predicate: (T) -> Bool) -> T? {
    for item in items where predicate(item) { return item }
    return nil
}

struct Stack<Element> {
    private var items: [Element] = []
    mutating func push(_ e: Element) { items.append(e) }
    mutating func pop() -> Element? { items.popLast() }
}

func largest<T: Comparable>(_ xs: [T]) -> T? { xs.max() }
```

Unlike Java, generics are **not erased**: the compiler can specialise them, so there is no boxing penalty and you can constrain with protocols (`T: Comparable`) and `where` clauses.

## Error handling

Errors are values conforming to `Error`; functions that can fail are marked `throws`, and callers must acknowledge with `try`.

```swift
enum ValidationError: Error {
    case empty
    case tooShort(min: Int)
}

func validate(password: String) throws {
    guard !password.isEmpty else { throw ValidationError.empty }
    guard password.count >= 8 else { throw ValidationError.tooShort(min: 8) }
}

do {
    try validate(password: "abc")
} catch ValidationError.tooShort(let min) {
    print("Need \(min) characters")
} catch {
    print("Other error: \(error)")
}
let result = try? validate(password: "longenough")    // Optional: nil on failure
```

There are no checked-exception signatures listing types in classic Swift (typed throws exist in recent versions), but the `throws` keyword is part of the signature. `Result<Success, Failure>` is available for storing outcomes.

## Memory management fundamentals

Swift uses **Automatic Reference Counting**. Each class instance has a count of strong references; when it reaches zero the instance is deinitialised immediately. Value types (structs, enums) are copied and need no counting for themselves.

```swift
final class Screen {
    var onClose: (() -> Void)?
    func configure() {
        onClose = { [weak self] in self?.dismiss() }   // avoids a strong cycle
    }
    func dismiss() {}
}
```

Two instances that strongly reference each other, or a closure stored on an object that captures the object, form a **retain cycle** and are never freed. Break cycles with `weak` (optional, becomes nil) or `unowned` (non-optional, crashes if used after release). There is no GC pause, but cycles are your responsibility. Later lessons cover ARC in depth.

## Summary

Swift pairs strong static typing with value semantics: `let` by default, structs and enums for models, classes for identity. Optionals make absence explicit and `guard let` keeps code flat. Enums carry data and force exhaustive handling, protocols with extensions replace interfaces and abstract classes, generics are specialised not erased, errors are thrown values, and ARC frees objects deterministically but needs `weak` or `unowned` to break cycles.

## Knowledge check

### What does `let` mean for a struct instance?
- Only reassigning the variable is blocked, its fields remain mutable
- The struct becomes a class
- It can only be used once
- [x] The whole value is immutable, including its stored properties
Why: A value type held in a `let` cannot be mutated. For a class, `let` only fixes the reference.

### What is the purpose of `guard let user else { return }`?
- It force-unwraps the value
- It creates a new optional
- [x] It unwraps the optional for the rest of the scope and exits early if it is nil
- It catches thrown errors
Why: The else branch must leave the scope, so the code after it can use a non-optional `user`.

### Which type has copy-on-write semantics and value behaviour?
- NSMutableArray
- [x] Array
- A class with an array property
- UnsafeMutablePointer
Why: Swift arrays behave as values; storage is copied only when a shared buffer is mutated.

### Why is an enum with associated values useful?
- It is faster than a struct
- It replaces access control
- [x] Each case can carry different data and the compiler enforces exhaustive handling
- It allows inheritance
Why: It models a closed set of alternatives, similar to a sealed hierarchy, and a `switch` must cover every case.

### How do you avoid a retain cycle in an escaping closure stored on `self`?
- Mark the class `final`
- Use `static`
- [x] Capture self weakly or unowned, for example `[weak self]`
- Make the closure `inout`
Why: A weak capture does not increase the retain count, so the object can be released.

## Exercises

### Safe average {easy}
Write `average(of:)` returning the mean of an `[Int]`, or nil for an empty array.
Input: `[2, 4, 9]` and `[]`
Expected: `5.0` and `nil`
Complexity: O(n) time, O(1) space.
Hint: Check emptiness before dividing.
Solution:
```swift
func average(of values: [Int]) -> Double? {
    guard !values.isEmpty else { return nil }
    return Double(values.reduce(0, +)) / Double(values.count)
}
```
Explain: The optional return type documents that an average does not exist for empty input, instead of returning 0 or crashing on a divide by zero. Reference code, not executed here.

### Model a payment result {medium}
Using the `PaymentResult` enum, write `isFinal(_:)` that returns true for `.success` and `.declined` and false for `.pending`, without a default case.
Input: `.pending`
Expected: `false`
Complexity: O(1).
Hint: Use a `switch` with each case.
Solution:
```swift
func isFinal(_ r: PaymentResult) -> Bool {
    switch r {
    case .success, .declined: return true
    case .pending: return false
    }
}
```
Explain: Omitting `default` means adding a new case later produces a compile error here, which forces you to decide its behaviour. Reference code, not executed here.

### Generic frequency counter {hard}
Write `frequencies<T: Hashable>(_ items: [T]) -> [T: Int]` and a function returning the most frequent element (ties broken by first occurrence).
Input: `["a","b","a","c","b","a"]`
Expected: `["a": 3, "b": 2, "c": 1]` and `"a"`
Complexity: O(n) time, O(k) space for k distinct elements.
Hint: Use a dictionary with a default value and track first-seen order.
Solution:
```swift
func frequencies<T: Hashable>(_ items: [T]) -> [T: Int] {
    var counts: [T: Int] = [:]
    for item in items { counts[item, default: 0] += 1 }
    return counts
}

func mostFrequent<T: Hashable>(_ items: [T]) -> T? {
    let counts = frequencies(items)
    var best: T?
    var bestCount = 0
    for item in items {                       // iterate the array to keep first-occurrence order
        let c = counts[item, default: 0]
        if c > bestCount { best = item; bestCount = c }
    }
    return best
}
```
Explain: Dictionary order is undefined, so tie-breaking by first occurrence requires iterating the original array. The strict `>` keeps the earliest element on ties. Reference code, not executed here.

## Interview

### What is the difference between a struct and a class in Swift? {beginner}
Short: Structs are value types copied on assignment; classes are reference types with identity and inheritance.
Detail: Structs and enums are copied, so each variable owns its data, which prevents accidental shared mutation and works well with SwiftUI. Classes are shared by reference, support inheritance, deinitialisers and identity checks (`===`), and are managed with ARC. Prefer structs; use classes for shared mutable state, identity or framework requirements.
Mistake: Saying structs are always on the stack and classes always on the heap. Storage depends on how the value is used.
Follow-up: What is copy-on-write? | When would you use an actor instead of a class?

### How do optionals work and how do you unwrap them safely? {intermediate}
Short: An optional is an enum with some and none cases; unwrap with `if let`, `guard let`, `??` or optional chaining.
Detail: `Optional<T>` is a generic enum, and the compiler forces you to handle nil before using the value. Prefer `guard let` for early exits, `??` for defaults and `map` and `flatMap` for transformations. Force unwrapping with `!` and implicitly unwrapped optionals should be limited to cases where nil is a programmer error.
Mistake: Sprinkling `!` to silence the compiler, which turns type errors into runtime crashes.
Follow-up: What is an implicitly unwrapped optional? | How does optional chaining short-circuit?

### How does ARC differ from Java's garbage collector? {advanced}
Short: ARC counts strong references and frees an object immediately at zero; there is no tracing collector, so cycles must be broken manually.
Detail: The compiler inserts retain and release operations, giving deterministic deinitialisation and no GC pauses, but reference cycles leak. Use `weak` for optional back-references such as delegates and `unowned` when the other object is guaranteed to outlive. Atomic reference counting has a cost, so passing classes around heavily is not free, which is another reason to prefer value types.
Mistake: Thinking ARC detects cycles automatically.
Follow-up: When is `unowned` safe? | How do you find a leak with Instruments?
