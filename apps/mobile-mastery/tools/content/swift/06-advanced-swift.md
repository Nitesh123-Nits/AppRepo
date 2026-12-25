---
id: sw-m06
module: sw-m06
title: Advanced Swift
blurb: Memory and value semantics (ARC, references, copy-on-write, stack and heap), advanced generics and metaprogramming features, and Swift concurrency: tasks, actors, Sendable, MainActor and AsyncSequence.
mins: 70
objectives: Explain ARC, reference strengths, retain cycles and copy-on-write precisely | Use advanced generics, property wrappers and result builders appropriately | Write structured concurrency with Tasks, TaskGroup, actors, Sendable and MainActor | Consume streams with AsyncSequence and relate Combine publishers to them
prereqs: sw-m05
links: Concurrency | https://docs.swift.org/swift-book/documentation/the-swift-programming-language/concurrency/ ;; Automatic Reference Counting | https://docs.swift.org/swift-book/documentation/the-swift-programming-language/automaticreferencecounting/ ;; Migrating to Swift 6 | https://www.swift.org/migration/documentation/migrationguide/ ;; Combine | https://developer.apple.com/documentation/combine
---
## ARC

**Automatic Reference Counting** inserts retain and release calls at compile time. Every class instance has a strong reference count; at zero, `deinit` runs and memory is freed immediately. Structs and enums are not reference counted themselves, but their stored class references (and some internal buffers) are.

```swift
final class Connection { deinit { print("closed") } }
func demo() {
    var a: Connection? = Connection()     // count 1
    var b = a                             // count 2
    a = nil                               // count 1
    b = nil                               // count 0 -> "closed" printed immediately
}
```

Implications for a Java developer: resource cleanup in `deinit` is **deterministic** (a reasonable place to remove observers, though not a replacement for explicit `close()`), there are no GC pauses, but reference counting is atomic and has a cost, so avoid copying class references in hot loops. Instruments' Allocations and the Memory Graph debugger show live objects and retain counts.

## Strong, weak, and unowned references

| Kind | Increments count | Type | After target is released |
|---|---|---|---|
| strong (default) | yes | normal | keeps it alive |
| `weak` | no | must be optional `var` | becomes `nil` safely |
| `unowned` | no | non-optional | **crash** if accessed (safe only when lifetime is guaranteed) |

```swift
final class Customer { let name: String; var card: CreditCard?; init(name: String) { self.name = name } }
final class CreditCard {
    unowned let customer: Customer          // a card never outlives its customer
    init(customer: Customer) { self.customer = customer }
}
protocol ScreenDelegate: AnyObject { func didFinish() }
final class Screen { weak var delegate: ScreenDelegate? }        // delegate pattern: weak back-reference
```

Use `weak` when the other object may disappear (delegates, parent references in UI), `unowned` only when you can prove the target outlives the reference. When in doubt, choose `weak`.

## Retain cycles

A **retain cycle** exists when objects strongly reference each other (directly or through closures), so counts never reach zero and memory leaks.

```swift
final class ProfileViewModel {
    var onUpdate: (() -> Void)?
    var name = ""
    func bind() {
        onUpdate = { print(self.name) }               // closure captures self strongly -> cycle
    }
    func bindSafely() {
        onUpdate = { [weak self] in
            guard let self else { return }
            print(self.name)
        }
    }
    deinit { print("released") }
}
```

Common sources: closures stored on `self`, delegates declared strong, `Timer` targets, Combine `sink` closures stored in `self.cancellables` that capture `self`, notification observers, and parent and child object references. Detect leaks with the Memory Graph debugger (purple exclamation marks), Instruments Leaks, and `deinit` logging in debug builds. Note that **non-escaping closures** and short-lived `Task`s do not need weak capture, but a long-running task stored on the owner can still retain it until it finishes.

## Copy-on-write

Value types that wrap storage (Array, Dictionary, Set, String) share their buffer until a **mutation** occurs, then copy only if the buffer is not uniquely referenced.

```swift
var a = [1, 2, 3]
var b = a            // no copy yet: shares a buffer
b.append(4)          // buffer is shared, so b copies first, then appends
// a == [1,2,3], b == [1,2,3,4]
```

You can implement it for your own types with `isKnownUniquelyReferenced`.

```swift
struct Image {
    private final class Storage { var pixels: [UInt8]; init(_ p: [UInt8]) { pixels = p } }
    private var storage: Storage
    init(pixels: [UInt8]) { storage = Storage(pixels) }
    mutating func setPixel(at i: Int, to v: UInt8) {
        if !isKnownUniquelyReferenced(&storage) { storage = Storage(storage.pixels) }   // copy only if shared
        storage.pixels[i] = v
    }
}
```

Value semantics give safe, predictable code without the cost of copying everything eagerly. A surprise: mutating a large array while a slice or another copy is alive can trigger a full copy, so keep an eye on performance in hot paths.

## Value vs reference semantics

Value types (struct, enum, tuple) behave as independent copies. Reference types (class, actor, closure) share identity.

```swift
struct PointV { var x = 0 }
final class PointR { var x = 0 }
var v1 = PointV(), v2 = v1; v2.x = 5       // v1.x is still 0
let r1 = PointR(), r2 = r1; r2.x = 5       // r1.x is 5: same object
```

Choose value types for data and models (thread safe by construction, easy to reason about, good for SwiftUI), and reference types for identity, shared mutable resources, interop and framework requirements. Mixed types are tricky: a struct holding a class reference **copies the reference, not the object**, so it only has value semantics if you make the inner object private and copy-on-write.

## Stack and heap

- **Stack:** fast, automatically managed, used for local values with a known size and lifetime.
- **Heap:** dynamically allocated memory for class instances, escaping closures' contexts, large or dynamically sized storage (array buffers), and existentials too big for inline storage.

The compiler decides placement and may optimise: a class instance that does not escape can be stack-allocated, and a struct stored in a class lives inside the heap object. So the folk rule "structs on the stack, classes on the heap" is a starting point, not a guarantee. Heap allocation costs more (allocation, reference counting, cache misses), so in hot paths prefer value types, avoid needless boxing of protocols (`any`) and reduce allocations, verified with Instruments Allocations.

## Protocol-oriented design

Advanced protocols include associated types, constraints, conditional conformance and opaque or existential types.

```swift
protocol Repository {
    associatedtype Entity: Identifiable
    func all() async throws -> [Entity]
    func find(id: Entity.ID) async throws -> Entity?
}

extension Array: Describable where Element: Describable {                // conditional conformance
    var summary: String { map(\.summary).joined(separator: ", ") }
}

func make() -> some Repository { InMemoryRepository<User>() }            // opaque: one hidden concrete type
let repos: [any Sendable] = []                                           // existential: any type conforming
```

Guidelines: use `some` for return values and parameters when one concrete type is fixed (static dispatch, optimised), `any` when you need heterogeneity at runtime, **primary associated types** (`any Repository<User>`) to constrain existentials where available, and keep protocol hierarchies shallow. Protocol extensions provide default implementations; methods declared only in the extension are statically dispatched, so a conforming type's same-named method will not override them through a protocol-typed variable.

## Advanced generics

```swift
func merge<S1: Sequence, S2: Sequence>(_ a: S1, _ b: S2) -> [S1.Element] where S1.Element == S2.Element { Array(a) + Array(b) }

struct Cache<Key: Hashable, Value> {
    private var storage: [Key: Value] = [:]
    subscript(key: Key) -> Value? { get { storage[key] } set { storage[key] = newValue } }
}

extension Collection where Element: Numeric { func sum() -> Element { reduce(0, +) } }

func printAll<each T>(_ items: repeat each T) { repeat print(each items) }       // parameter packs (Swift 5.9)
```

Concepts: associated types, `where` clauses and same-type constraints, conditional conformances, generic subscripts, `some` and `any`, and variadic generics (parameter packs). Swift generics are **specialised** by the optimiser when the concrete type is visible, unlike Java's erasure. Overly clever generic code hurts compile times and readability, so keep abstractions justified by reuse.

## Property wrappers

A **property wrapper** encapsulates get and set logic that can be reused across properties.

```swift
@propertyWrapper
struct Clamped<Value: Comparable> {
    private var value: Value
    let range: ClosedRange<Value>
    init(wrappedValue: Value, _ range: ClosedRange<Value>) { self.range = range; self.value = min(max(wrappedValue, range.lowerBound), range.upperBound) }
    var wrappedValue: Value {
        get { value }
        set { value = min(max(newValue, range.lowerBound), range.upperBound) }
    }
    var projectedValue: ClosedRange<Value> { range }                     // accessed with $property
}

struct Player { @Clamped(0...100) var health = 100 }
var p = Player(); p.health = 250        // 100
```

`@State`, `@Binding`, `@AppStorage` and `@Published` are property wrappers. Use them for validation, persistence and synchronisation, but beware of hidden side effects. Note that **macros** such as `@Observable` and `@Model` are a newer mechanism that generates code at compile time.

## Result builders

A **result builder** turns a sequence of statements into a value, which powers SwiftUI's `@ViewBuilder`.

```swift
@resultBuilder
struct HTMLBuilder {
    static func buildBlock(_ parts: String...) -> String { parts.joined() }
    static func buildOptional(_ part: String?) -> String { part ?? "" }
    static func buildEither(first part: String) -> String { part }
    static func buildEither(second part: String) -> String { part }
}

func html(@HTMLBuilder content: () -> String) -> String { "<div>" + content() + "</div>" }

let page = html {
    "<h1>Hello</h1>"
    if showFooter { "<footer>Bye</footer>" }
}
```

Use them for DSLs (UI, configuration, queries). They add compile-time complexity and error messages can be confusing, so reserve them for code that benefits from declarative syntax.

## Structured concurrency

Swift's concurrency model (async/await, tasks, actors) gives **structured** lifetimes: child tasks cannot outlive their parent scope, cancellation propagates, and errors surface at the `await`.

```swift
func fetchProfileAndOrders(id: Int) async throws -> (User, [Order]) {
    async let user = api.user(id)            // child task starts immediately
    async let orders = api.orders(userID: id)
    return try await (user, orders)          // waits for both; if one throws, the other is cancelled
}
```

An `await` is a **suspension point**: the function may give up its thread and resume later, possibly on another thread. Concurrency is cooperative: tasks run on a limited thread pool, so **never block** a thread (`sleep`, semaphores, synchronous I/O) inside async code. This is the closest equivalent to Java's virtual threads plus structured concurrency, but with compile-time data-race checking (see Sendable).

Swift 6 introduced the opt-in **Swift 6 language mode** with compile-time data-race safety, and later releases (6.2 and onward) added options to make concurrency more approachable, such as running code on the main actor by default for app targets. Check the current Swift and Xcode release notes for the defaults and migration steps of your toolchain.

## Tasks

A `Task` is a unit of asynchronous work. `Task { }` starts an **unstructured** task that inherits the current actor and priority; `Task.detached { }` inherits neither.

```swift
@MainActor final class SearchModel {
    private var searchTask: Task<Void, Never>?
    var results: [Item] = []

    func search(_ text: String) {
        searchTask?.cancel()                                   // cancel the previous request
        searchTask = Task {
            try? await Task.sleep(for: .milliseconds(250))     // debounce
            guard !Task.isCancelled else { return }
            if let items = try? await api.search(text) { results = items }   // back on the main actor
        }
    }
}
```

Cancellation is **cooperative**: you must check `Task.isCancelled` or call `try Task.checkCancellation()`, or use APIs that throw `CancellationError`. SwiftUI's `.task` modifier ties a task to the view's lifetime. Prefer structured child tasks (`async let`, `TaskGroup`) to detached ones. Task-local values (`@TaskLocal`) carry context such as trace ids.

## TaskGroup

`TaskGroup` runs a **dynamic number** of child tasks in parallel and collects results.

```swift
func thumbnails(for urls: [URL]) async throws -> [URL: UIImage] {
    try await withThrowingTaskGroup(of: (URL, UIImage).self) { group in
        var iterator = urls.makeIterator()
        var running = 0
        let limit = 4                                          // bound concurrency
        while running < limit, let url = iterator.next() { group.addTask { (url, try await loadThumbnail(url)) }; running += 1 }

        var result: [URL: UIImage] = [:]
        while let (url, image) = try await group.next() {
            result[url] = image
            if let next = iterator.next() { group.addTask { (next, try await loadThumbnail(next)) } }
        }
        return result
    }
}
```

Results arrive in completion order, so key them by id. Without a limit, a group can start thousands of tasks at once, so throttle as shown. If a child throws, the group cancels the others, and the error propagates when you `await` the group.

## Actors

An **actor** is a reference type that protects its mutable state by allowing **one task at a time** to run its isolated code.

```swift
actor InventoryStore {
    private var stock: [String: Int] = [:]
    func add(_ sku: String, quantity: Int) { stock[sku, default: 0] += quantity }
    func remove(_ sku: String, quantity: Int) throws {
        guard stock[sku, default: 0] >= quantity else { throw StoreError.insufficient }
        stock[sku, default: 0] -= quantity
    }
    nonisolated let name = "main store"                       // immutable data may be nonisolated
}

let store = InventoryStore()
await store.add("pen", quantity: 10)                         // access from outside requires await
```

Actors replace locks and serial queues for most cases. Key caveats: **reentrancy** (while an actor method is suspended at an `await`, other calls can run, so state may have changed after the await; do checks and mutations without suspension in between), actor hops cost something, and long synchronous work inside an actor blocks it. Use `nonisolated` for non-mutating members and global actors (`@MainActor`) for shared isolation domains.

## Sendable

`Sendable` marks types whose values can be **safely shared across concurrency domains** (tasks, actors). The compiler checks it, which is how Swift detects data races at compile time.

```swift
struct User: Sendable { let id: Int; let name: String }             // immutable value: fine (implicit for simple structs)
final class Counter: @unchecked Sendable {                           // you promise it is thread-safe
    private let lock = NSLock(); private var n = 0
    func increment() { lock.lock(); n += 1; lock.unlock() }
}
func process(_ work: @Sendable @escaping () -> Void) { Task.detached { work() } }
```

Rules: value types of Sendable members are Sendable, actors are Sendable, classes must be `final` with immutable stored properties (or use locks and `@unchecked Sendable` with care), and closures crossing domains are `@Sendable` and cannot capture mutable state. In Swift 6 language mode violations are errors, and in Swift 5 mode they are warnings under strict concurrency checking. Newer releases add features such as region-based isolation (`sending` parameters) that reduce false positives; read the migration guide for your version.

## MainActor

`@MainActor` is a global actor representing the main thread; UI code must run on it.

```swift
@MainActor
final class ProfileViewModel: ObservableObject {
    @Published var user: User?
    func load() async {
        let fetched = try? await api.user()          // suspends; network work does not block the main thread
        user = fetched                               // resumes on the main actor automatically
    }
    nonisolated func formattedID(_ id: Int) -> String { "#\(id)" }
}

func heavy() async -> Report {
    await Task.detached(priority: .userInitiated) { buildReport() }.value     // move CPU work off the main actor
}
```

Mark view models with `@MainActor`, keep the main actor free of long computations, and use `MainActor.run` or `await` to hop when needed. In SwiftUI, `View.body` is main-actor isolated in modern SDKs. Replace `DispatchQueue.main.async` with actor isolation in new code.

## AsyncSequence

`AsyncSequence` is like `Sequence` but its elements arrive asynchronously, consumed with `for await`.

```swift
for try await line in URL(string: "https://example.com/log")!.lines {
    process(line)                                             // streaming text without loading everything
}

func ticker() -> AsyncStream<Int> {
    AsyncStream { continuation in
        let task = Task { var i = 0; while !Task.isCancelled { continuation.yield(i); i += 1; try? await Task.sleep(for: .seconds(1)) }; continuation.finish() }
        continuation.onTermination = { _ in task.cancel() }
    }
}

for await value in NotificationCenter.default.notifications(named: .UIApplicationDidBecomeActive) { refresh() }
```

`AsyncStream` and `AsyncThrowingStream` bridge callback-based APIs. Consume streams in a task tied to a lifetime and cancel them, because an infinite sequence otherwise keeps the task alive. The algorithms package adds operators (debounce, merge), whereas Combine already provides many of them.

## Combine internals

Combine is built from **Publisher**, **Subscriber** and **Subscription** protocols with **demand-based backpressure**.

```
Publisher.subscribe(subscriber)
  -> creates a Subscription and calls subscriber.receive(subscription:)
  -> subscriber calls subscription.request(.max(n))      // demand
  -> publisher sends values via subscriber.receive(_:) returning additional demand
  -> publisher sends completion (.finished or .failure) once
```

```swift
let cancellable = [1, 2, 3].publisher
    .map { $0 * 2 }
    .filter { $0 > 2 }
    .sink(receiveCompletion: { print($0) }, receiveValue: { print($0) })
```

Operators are publishers that wrap an upstream and return new publishers, so a chain is a nested value that only starts work when subscribed. Subscriptions are retained by the `AnyCancellable` you must keep. `PassthroughSubject` and `CurrentValueSubject` inject values manually, `receive(on:)` hops schedulers, and `share()` multicasts one upstream. `@Published` is a property wrapper exposing a publisher. Compared with async sequences, Combine has built-in time operators, multicasting and explicit backpressure, whereas async/await integrates with structured concurrency and cancellation. New code usually favours async/await and Observation, and Combine remains common in existing code and for time-based pipelines.

## Summary

ARC frees objects at zero strong references; use `weak` or `unowned` to break retain cycles, especially in stored closures and delegates. Value semantics with copy-on-write keep data safe and cheap, and heap versus stack placement is an optimiser decision, so measure. Advanced generics, property wrappers and result builders enable expressive APIs when used with restraint. Structured concurrency with tasks, task groups and actors replaces locks and queues, `Sendable` and `@MainActor` let the compiler check isolation, and `AsyncSequence` and Combine handle streams.

## Knowledge check

### What happens when a `weak` reference's target is deallocated?
- The app crashes
- The reference keeps the object alive
- [x] The weak reference becomes nil
- The reference points to garbage
Why: Weak references are optional and zeroed automatically. Unowned references would crash on access.

### Why can actor state change across an `await` inside an actor method?
- Actors are not thread safe
- The compiler reorders code
- [x] Actors are reentrant, so other calls can run while a method is suspended
- awaits copy the actor
Why: Re-check assumptions after suspension points, or avoid suspensions between a check and the mutation.

### When does copy-on-write actually copy the buffer?
- On every assignment
- Never
- [x] When a shared buffer is mutated
- When the array is read
Why: Assignment shares storage; the first mutation of a non-uniquely referenced buffer triggers a copy.

### What does `Sendable` communicate to the compiler?
- A type can be serialised to JSON
- A type is allocated on the stack
- [x] Values of the type can be safely passed between concurrency domains
- A type cannot be mutated by anyone
Why: It is the compile-time contract used to detect data races.

### Why should you not block a thread with `Thread.sleep` inside async code?
- It is deprecated syntax
- It slows down compilation
- [x] The cooperative thread pool is small, so blocking can starve other tasks
- It cancels the task
Why: Use `Task.sleep`, which suspends without holding a thread.

## Exercises

### Fix a leak {easy}
The view model below is never deinitialised. Fix it.
Input: `timer = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { _ in self.tick() }`
Expected: `deinit` runs when the owner is released
Complexity: O(1).
Hint: The run loop retains the timer, and the closure retains self.
Solution:
```swift
final class Clock {
    private var timer: Timer?
    func start() {
        timer = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in self?.tick() }
    }
    func stop() { timer?.invalidate(); timer = nil }
    private func tick() { print("tick") }
    deinit { timer?.invalidate() }
}
```
Explain: The scheduled timer is retained by the run loop and holds the closure, which captured `self` strongly. A weak capture breaks the cycle, and `invalidate` stops it explicitly. Reference code, not executed here.

### Bounded parallel downloads {medium}
Write `downloadAll(_:limit:)` that downloads URLs with at most `limit` in flight and returns results in the original order.
Input: 20 URLs, limit 4
Expected: never more than 4 concurrent requests
Complexity: O(n) time overall; O(limit) concurrent tasks.
Hint: Seed the group with `limit` tasks and add one as each finishes; keep the index.
Solution:
```swift
func downloadAll(_ urls: [URL], limit: Int = 4) async throws -> [Data] {
    var results = [Data?](repeating: nil, count: urls.count)
    try await withThrowingTaskGroup(of: (Int, Data).self) { group in
        var next = 0
        func enqueue() {
            guard next < urls.count else { return }
            let index = next, url = urls[index]
            next += 1
            group.addTask { (index, try await URLSession.shared.data(from: url).0) }
        }
        for _ in 0..<min(limit, urls.count) { enqueue() }
        while let (index, data) = try await group.next() {
            results[index] = data
            enqueue()
        }
    }
    return results.compactMap { $0 }
}
```
Explain: Completion order is arbitrary, so each result carries its index. Adding a new task after each completion keeps exactly `limit` running. Errors cancel the remaining tasks. Reference code, not executed here.

### A thread-safe cache actor with in-flight de-duplication {hard}
Write `actor AsyncCache<Key: Hashable & Sendable, Value: Sendable>` whose `value(for:load:)` ensures one load per key even when many callers ask at once.
Input: 5 concurrent calls for the same key
Expected: the loader runs once
Complexity: O(1) per call.
Hint: Store `Task`s in a dictionary, not only values.
Solution:
```swift
actor AsyncCache<Key: Hashable & Sendable, Value: Sendable> {
    private var entries: [Key: Task<Value, Error>] = [:]

    func value(for key: Key, load: @escaping @Sendable () async throws -> Value) async throws -> Value {
        if let existing = entries[key] { return try await existing.value }
        let task = Task { try await load() }
        entries[key] = task
        do { return try await task.value }
        catch { entries[key] = nil; throw error }       // do not cache failures
    }
    func invalidate(_ key: Key) { entries[key] = nil }
}
```
Explain: Because the actor stores the in-flight task before suspending, later callers join it, so the loader runs once even with reentrancy. Failed loads are removed to allow retries. Note that cancelling one caller does not cancel the shared task here, which is a design choice to document. Reference code, not executed here.

## Interview

### Explain strong, weak and unowned references. {beginner}
Short: Strong keeps an object alive, weak does not and becomes nil, and unowned does not keep it alive and must never outlive it.
Detail: ARC counts strong references. Weak references are optional and set to nil when the object is released, which suits delegates and parent links. Unowned references are non-optional, so they are safe only when the referenced object is guaranteed to live at least as long, otherwise access crashes.
Mistake: Using `unowned` to avoid optional unwrapping.
Follow-up: How do capture lists work? | How do you find a leak?

### How do actors prevent data races, and what are their limits? {intermediate}
Short: An actor serialises access to its isolated state, but reentrancy and suspension points mean invariants must be restored before each `await`.
Detail: Calls from outside are asynchronous and queued, and the compiler enforces isolation. Actors do not prevent logical races across awaits, they can become bottlenecks when heavy work runs inside, and passing non-Sendable values in and out is checked. Use `nonisolated` for immutable data, keep actor methods short, and move CPU-heavy work to separate tasks.
Mistake: Assuming state is unchanged after an `await` within the same actor method.
Follow-up: What is a global actor? | When would you use a lock instead?

### How would you migrate a large app to Swift 6 data-race safety? {advanced}
Short: Enable strict concurrency checking incrementally per module, fix warnings with isolation and Sendable, then switch to Swift 6 mode.
Detail: Start with leaf modules, mark UI types `@MainActor`, make models value types or Sendable, replace queues and locks with actors, wrap legacy callbacks with continuations or streams, annotate remaining unsafe types with documented `@unchecked Sendable`, and use the migration guide's tooling. Verify behaviour with tests and the Thread Sanitizer, and keep the checks on in CI.
Mistake: Sprinkling `@unchecked Sendable` everywhere to silence warnings, which removes the safety.
Follow-up: What are continuations? | How do you bridge a delegate API to async/await?
