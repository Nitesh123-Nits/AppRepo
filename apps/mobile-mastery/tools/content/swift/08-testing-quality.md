---
id: sw-m08
module: sw-m08
title: Testing and Quality
blurb: Test iOS apps with XCTest and Swift Testing, unit and UI tests, mocks and injected dependencies, snapshots and performance tests, and find defects with Instruments, sanitizers and static analysis.
mins: 55
objectives: Write fast, deterministic unit tests with XCTest and Swift Testing | Isolate code with injected fakes and write reliable UI and snapshot tests | Measure performance regressions and debug memory, threading and address errors | Use Instruments, sanitizers and static analysis as part of the quality gate
prereqs: sw-m07
links: Testing in Xcode | https://developer.apple.com/documentation/xcode/testing ;; Swift Testing | https://developer.apple.com/documentation/testing ;; XCTest | https://developer.apple.com/documentation/xctest ;; Instruments | https://developer.apple.com/documentation/xcode/instruments
---
## XCTest

**XCTest** is Apple's long-standing test framework, integrated with Xcode, the Test navigator and `xcodebuild test`. Tests are methods starting with `test` in `XCTestCase` subclasses. It supports unit tests, UI tests (XCUITest) and performance tests.

```swift
import XCTest
@testable import Shop

final class PricingTests: XCTestCase {
    private var sut: PricingService!

    override func setUp() { super.setUp(); sut = PricingService(taxRate: 0.18) }
    override func tearDown() { sut = nil; super.tearDown() }

    func testTotalIncludesTax() {
        XCTAssertEqual(sut.total(for: [Money(amount: 1000, currency: "INR")]).amount, 1180)
    }
    func testNegativeQuantityThrows() {
        XCTAssertThrowsError(try sut.line(sku: "pen", quantity: -1)) { error in
            XCTAssertEqual(error as? PricingError, .invalidQuantity)
        }
    }
    func testAsyncLoad() async throws {
        let items = try await sut.loadCatalog()
        XCTAssertFalse(items.isEmpty)
    }
}
```

Assertions: `XCTAssertEqual`, `XCTAssertTrue`, `XCTAssertNil`, `XCTAssertThrowsError`, and `XCTUnwrap` for optionals. `@testable import` exposes `internal` symbols. Async tests are supported with `async throws` test methods (older code uses `XCTestExpectation` with `wait(for:timeout:)`). Name tests by behaviour, keep each to one reason to fail, and use the AAA structure (arrange, act, assert).

## Swift Testing

**Swift Testing** is the newer, macro-based framework (introduced with Swift 6 and Xcode 16) that works alongside XCTest. It uses `@Test`, `#expect` and `#require`, and supports parameterised tests and tags.

```swift
import Testing
@testable import Shop

@Suite("Pricing")
struct PricingTests {
    let sut = PricingService(taxRate: 0.18)

    @Test("total includes tax")
    func totalIncludesTax() {
        #expect(sut.total(for: [Money(amount: 1000, currency: "INR")]).amount == 1180)
    }

    @Test("discount rules", arguments: [(1000, 10, 900), (999, 10, 899), (500, 100, 0)])
    func discount(price: Int, percent: Int, expected: Int) {
        #expect(sut.applyDiscount(price, percent: percent) == expected)
    }

    @Test func throwsOnInvalidQuantity() {
        #expect(throws: PricingError.invalidQuantity) { try sut.line(sku: "pen", quantity: -1) }
    }

    @Test func firstItemIsLoaded() async throws {
        let items = try await sut.loadCatalog()
        let first = try #require(items.first)          // stops the test if nil
        #expect(first.sku.isEmpty == false)
    }
}
```

Features: plain Swift expressions in `#expect` (failures show the sub-expressions), parameterised tests that run in parallel by default, `@Suite` grouping with a fresh instance per test, traits like `.tags(...)`, `.disabled`, `.enabled(if:)` and `.timeLimit`, and `confirmation` for callbacks. It does **not** support UI tests or performance metrics, which stay with XCTest, so a project often uses both. Check the Xcode version requirement for your CI.

## Unit testing

A unit test checks one behaviour in isolation: fast (milliseconds), deterministic, no network, disk or real time. The testing pyramid applies: many unit tests, fewer integration tests, few UI tests.

```swift
@MainActor
final class CartViewModelTests: XCTestCase {
    func testAddingSameItemIncrementsQuantity() {
        let vm = CartViewModel(pricing: PricingService(taxRate: 0))
        vm.add(.pen); vm.add(.pen)
        XCTAssertEqual(vm.lines.count, 1)
        XCTAssertEqual(vm.lines.first?.quantity, 2)
    }
}
```

What to unit test: domain logic, view models (state transitions), mappers and parsers, validators, formatters, reducers and routers. Include edge cases (empty, boundary, invalid input, locale, time zone and daylight saving), error paths and cancellation. Do not test the framework (that `Text` renders), and avoid asserting private implementation details.

## UI testing

**XCUITest** drives the app like a user through the accessibility layer, in a separate process. Use it for a few critical journeys.

```swift
final class CheckoutUITests: XCTestCase {
    override func setUpWithError() throws { continueAfterFailure = false }

    func testUserCanPlaceOrder() {
        let app = XCUIApplication()
        app.launchArguments += ["-uiTesting"]                    // app switches to stub backend
        app.launchEnvironment["API_BASE_URL"] = "http://localhost:8080"
        app.launch()

        app.buttons["addToCart.pen"].tap()
        app.buttons["cartButton"].tap()
        app.buttons["checkoutButton"].tap()
        XCTAssertTrue(app.staticTexts["orderConfirmation"].waitForExistence(timeout: 5))
    }
}
```

Set `accessibilityIdentifier` on elements for stable queries, use `waitForExistence` instead of sleeps, reset state per test (launch arguments for a clean database), stub the backend, and keep tests independent. UI tests are slow and can be flaky, so run them in CI on a fixed simulator configuration, record failures with screenshots, and keep them few.

## Mocking

Swift has no runtime proxy mocking like Mockito (no reflection-based mock generation), so you write **fakes, stubs and spies** against protocols, or generate them with tools (Sourcery, Mockolo and macros-based libraries, which are third-party).

```swift
protocol PaymentGateway { func charge(_ amount: Money, token: String) async throws -> Receipt }

final class SpyPaymentGateway: PaymentGateway {
    private(set) var charges: [(Money, String)] = []
    var result: Result<Receipt, Error> = .success(Receipt(id: "R1"))
    func charge(_ amount: Money, token: String) async throws -> Receipt {
        charges.append((amount, token))
        return try result.get()
    }
}

func testDeclinedCardShowsError() async {
    let gateway = SpyPaymentGateway()
    gateway.result = .failure(PaymentError.declined)
    let vm = CheckoutViewModel(gateway: gateway)
    await vm.pay()
    XCTAssertEqual(vm.state, .failed("Card declined"))
    XCTAssertEqual(gateway.charges.count, 1)
}
```

Terminology: a **stub** returns canned values, a **spy** records calls, a **fake** is a working lightweight implementation (in-memory database) and a **mock** verifies expectations. Prefer fakes and state-based assertions to heavy interaction verification, which couples tests to implementation. For networking, `URLProtocol` subclasses can stub HTTP at the URLSession level.

## Dependency injection for testing

Testability is a design property: inject **every non-deterministic or external dependency**.

```swift
struct Dependencies {
    var now: () -> Date = Date.init
    var uuid: () -> UUID = UUID.init
    var api: APIClientProtocol
    var store: OrderStore
}

final class OrderService {
    private let deps: Dependencies
    init(deps: Dependencies) { self.deps = deps }
    func makeOrder() -> Order { Order(id: deps.uuid(), createdAt: deps.now()) }
}

func testOrderUsesInjectedClock() {
    let fixedDate = Date(timeIntervalSince1970: 1_700_000_000)
    let fixedID = UUID(uuidString: "00000000-0000-0000-0000-000000000001")!
    let service = OrderService(deps: .init(now: { fixedDate }, uuid: { fixedID }, api: StubAPI(), store: InMemoryStore()))
    XCTAssertEqual(service.makeOrder().createdAt, fixedDate)
}
```

Inject clocks (`Clock` protocol or closures), random and id generators, network, storage, file system, notification center and locale. For SwiftUI previews and UI tests, the same dependency struct supplies stubs. Avoid singletons (`URLSession.shared`, `Date()`, `UserDefaults.standard`) inside business logic.

## Snapshot testing

**Snapshot tests** render a view and compare it with a stored reference image (or text dump), catching unintended visual changes. The common library is pointfreeco's swift-snapshot-testing (third-party).

```swift
// Illustrative: verify the API against the library version you use.
func testOrderRowLooksRight() {
    let view = OrderRow(order: .sample).frame(width: 375)
    assertSnapshot(of: UIHostingController(rootView: view), as: .image(on: .iPhone13))
}
```

Tips: pin the **simulator model, OS and scale** (rendering differs between versions), snapshot components rather than full screens, test dark mode, large Dynamic Type and right-to-left, record references deliberately and review diffs in pull requests, and keep images small. Snapshots complement but do not replace behavioural tests, and they can become noisy if the whole team does not agree on the environment.

## Performance testing

XCTest's `measure` runs a block several times and compares with a stored **baseline**.

```swift
func testParsingLargePayloadPerformance() throws {
    let data = try fixture("orders-10k.json")
    measure(metrics: [XCTClockMetric(), XCTMemoryMetric()]) {
        _ = try? JSONDecoder().decode([Order].self, from: data)
    }
}

func testLaunchPerformance() throws {
    measure(metrics: [XCTApplicationLaunchMetric()]) { XCUIApplication().launch() }
}
```

Other metrics: CPU, storage writes, `XCTOSSignpostMetric` for custom signposts in your code. Run on **real devices** for meaningful numbers, set baselines per device class, and watch trends in CI (such as Xcode Cloud or MetricKit in production) rather than single runs. Use `os_signpost` or `OSSignposter` to mark intervals you care about, then view them in Instruments.

## Memory debugging

Memory problems on iOS are retain cycles (leaks), abandoned memory (reachable but unneeded), excessive footprint (images) and crashes from overuse (jetsam kills).

Tools and techniques:

- **Debug Memory Graph** in Xcode: pause the app and inspect object graphs. Leaked objects appear with purple warnings, and you can follow strong references.
- **Instruments Leaks and Allocations:** generation marks (mark before and after repeating a flow, look at what persisted), live bytes and call stacks.
- **`deinit` logging** and unit tests that assert deallocation:

```swift
func testViewModelIsReleased() {
    weak var weakVM: ProfileViewModel?
    autoreleasepool {
        let vm = ProfileViewModel(api: StubAPI())
        vm.bind()
        weakVM = vm
    }
    XCTAssertNil(weakVM, "ProfileViewModel leaked: check closures capturing self")
}
```

- **Zombie objects** (a scheme diagnostic) help with messages sent to deallocated objects, mostly in Objective-C code.
- Watch **footprint** in the Memory gauge, downsample images, and respond to memory warnings.

## Instruments

**Instruments** is the profiler suite for investigating performance and behaviour on real devices with Release-like builds (profile with the Profile action, not Debug).

| Instrument | Use |
|---|---|
| Time Profiler | CPU hot spots and call trees |
| Allocations, Leaks | Memory growth and leaks |
| SwiftUI | View body evaluations and update causes |
| Animation Hitches, Core Animation | Dropped frames and render passes |
| Network, HTTP traffic | Requests and sizes |
| Energy Log | Battery impact |
| Swift Tasks, Concurrency | Task and actor behaviour |
| App Launch | Start-up phases |
| File Activity, System Trace | I/O and thread scheduling |

Workflow: define the symptom, record a short trace of just that scenario, invert the call tree to find the heaviest frames, fix one thing, record again and compare. Add signposts to correlate your own code with the trace.

## Thread Sanitizer

**Thread Sanitizer (TSan)** instruments memory accesses at runtime to detect **data races** (two threads touching the same memory with at least one write and no synchronisation) and some lock issues. Enable it in the scheme's Diagnostics.

```swift
final class Counter {
    var value = 0                                                // racy
    func incrementConcurrently() {
        DispatchQueue.concurrentPerform(iterations: 1000) { _ in value += 1 }   // TSan reports a data race
    }
}
```

Fix by confining state to an actor or serial queue, or protecting it with a lock. Run test suites under TSan in CI regularly, because it slows execution (roughly 5 to 10 times) and uses more memory, and it works in the simulator but not for some device configurations. Swift 6 strict concurrency finds many races at compile time, but TSan still catches races involving unsafe code, C and Objective-C libraries and `@unchecked Sendable` types.

## Address Sanitizer

**Address Sanitizer (ASan)** detects memory errors in unsafe code: use after free, buffer overflows, stack and heap overruns and double frees. They are rare in pure Swift but appear with `UnsafePointer`, C and C++ libraries, Objective-C and Metal interop.

```swift
let buffer = UnsafeMutablePointer<Int>.allocate(capacity: 4)
buffer.initialize(repeating: 0, count: 4)
buffer[4] = 1                    // out of bounds write: ASan reports a heap-buffer-overflow
buffer.deallocate()
```

Enable it in scheme diagnostics (it cannot run together with Thread Sanitizer), run it over unit and UI tests in CI nightly, and use **Undefined Behavior Sanitizer** and the **Main Thread Checker** (on by default) for other classes of defects. Together, sanitizers catch problems that crash only occasionally in production.

## Static analysis

Static analysis finds issues without running code.

- **Compiler warnings as errors** (`SWIFT_TREAT_WARNINGS_AS_ERRORS` for CI), strict concurrency checking and exhaustive switch checks.
- **Xcode's Analyze** (Clang static analyzer, mainly for Objective-C and C) finds leaks and null dereferences.
- **SwiftLint** (third-party) enforces style and catches patterns like force unwraps, long functions and cyclomatic complexity; **SwiftFormat** automates formatting.
- **Dependency and security scanning:** audit packages, scan for secrets, use the privacy manifest checks.
- **Coverage** in Xcode (code coverage setting) as a signal, not a goal.

```yaml
# .swiftlint.yml (excerpt)
opt_in_rules: [force_unwrapping, empty_count, unused_import]
disabled_rules: [todo]
force_unwrapping: error
line_length: { warning: 140, error: 200 }
```

Make the pipeline: format check, lint, build with warnings as errors, unit tests with parallel execution, tests under sanitizers on a schedule, UI tests on merge, and upload results and coverage. Review new warnings in pull requests.

## Summary

Use XCTest for unit, UI and performance tests and Swift Testing for modern, parameterised unit tests, keeping the pyramid wide at the bottom. Make logic testable by injecting clocks, ids, networks and stores behind protocols and writing fakes and spies by hand or with generators. Keep UI and snapshot tests few and environment-pinned, track performance with baselines, and find defects with the memory graph, Instruments, Thread and Address Sanitizer, strict compiler settings and linting in CI.

## Knowledge check

### What is the main benefit of parameterised tests in Swift Testing?
- They skip assertions
- They run on the main thread only
- [x] One test body runs for many inputs, with each case reported separately
- They replace UI tests
Why: The `arguments:` parameter feeds cases into the same logic, giving clearer failures with less duplication.

### Why inject a clock and an id generator into a service?
- To speed up compilation
- To avoid ARC
- [x] Time and random values make tests non-deterministic unless they can be controlled
- Because Swift forbids Date()
Why: Fixed values give repeatable assertions.

### Which tool finds data races at runtime?
- SwiftLint
- Address Sanitizer
- [x] Thread Sanitizer
- Static analyzer
Why: TSan instruments memory accesses to detect unsynchronised concurrent access.

### Where should performance be profiled?
- Debug builds in the simulator
- Any build without a device
- [x] Release-like builds on real devices
- Only in production
Why: Debug builds and simulators distort timing and memory behaviour.

### What makes snapshot tests unreliable if ignored?
- They cannot test colours
- They require Objective-C
- [x] Rendering varies with simulator model, OS version and scale, so the environment must be pinned
- They run only on macOS
Why: Different environments produce small pixel differences that cause false failures.

## Exercises

### Test with an injected clock {easy}
Write a test for a `TrialService` that says a trial has expired after 14 days, using an injected `now` closure.
Input: start 2024-01-01, now 2024-01-16
Expected: `isExpired == true`
Complexity: O(1).
Hint: Pass the date as a dependency.
Solution:
```swift
struct TrialService {
    var now: () -> Date
    func isExpired(start: Date) -> Bool {
        Calendar(identifier: .gregorian).dateComponents([.day], from: start, to: now()).day.map { $0 >= 14 } ?? false
    }
}

@Test func trialExpiresAfterFourteenDays() {
    let cal = Calendar(identifier: .gregorian)
    let start = cal.date(from: DateComponents(year: 2024, month: 1, day: 1))!
    let later = cal.date(from: DateComponents(year: 2024, month: 1, day: 16))!
    let sut = TrialService(now: { later })
    #expect(sut.isExpired(start: start))
}
```
Explain: The clock is a closure so the test controls time exactly. Using a fixed calendar avoids dependence on the device's calendar settings. Reference code, not executed here.

### Detect a leak in a unit test {medium}
Write a test that fails if `SearchViewModel` is retained after being released, and fix the leak in `bind()`.
Input: a view model whose closure captures self
Expected: the weak reference becomes nil
Complexity: O(1).
Hint: Use `weak var` and `autoreleasepool`.
Solution:
```swift
final class SearchViewModel {
    var onResults: (([String]) -> Void)?
    var lastQuery = ""
    func bind() { onResults = { [weak self] _ in self?.lastQuery = "updated" } }     // fixed: weak capture
}

func testSearchViewModelDoesNotLeak() {
    weak var weakVM: SearchViewModel?
    autoreleasepool {
        let vm = SearchViewModel()
        vm.bind()
        weakVM = vm
    }
    XCTAssertNil(weakVM)
}
```
Explain: With a strong capture, the object references the closure and the closure references the object, so the weak reference never clears and the test fails. The capture list restores deallocation. Reference code, not executed here.

### Make a flaky async test deterministic {hard}
A test sleeps for 1 second and then checks that a debounced search ran once. Rewrite it without real sleeping.
Input: 3 rapid keystrokes then a 300 ms debounce
Expected: exactly one search call
Complexity: not applicable.
Hint: Inject a controllable clock or scheduler.
Solution:
```swift
final class Debouncer {
    private let delay: Duration
    private let sleep: @Sendable (Duration) async throws -> Void
    private var task: Task<Void, Never>?

    init(delay: Duration = .milliseconds(300), sleep: @escaping @Sendable (Duration) async throws -> Void = { try await Task.sleep(for: $0) }) {
        self.delay = delay; self.sleep = sleep
    }
    func call(_ action: @escaping @Sendable () async -> Void) {
        task?.cancel()
        task = Task { [delay, sleep] in
            do { try await sleep(delay) } catch { return }
            await action()
        }
    }
    func waitUntilIdle() async { await task?.value }
}

func testDebounceRunsOnce() async {
    let calls = Counter()
    let debouncer = Debouncer(sleep: { _ in })           // no real delay in tests
    for _ in 0..<3 { debouncer.call { await calls.increment() } }
    await debouncer.waitUntilIdle()
    #expect(await calls.value == 1)
}
```
Explain: Injecting the sleep function removes wall-clock waiting. Cancelling the earlier task means only the last call executes, which the test can await deterministically. Swift's `Clock` protocol with a test clock from a library gives the same effect. Reference code, not executed here.

## Interview

### How do you decide what to unit test versus UI test? {beginner}
Short: Unit test logic and state transitions heavily, and UI test only a few critical user journeys.
Detail: Unit tests are fast and precise, so put business rules, view models, parsing and validation there. UI tests are slow and brittle but verify the integration of screens, navigation and the real app process, so cover sign-in, purchase and similar flows with stubbed backends. Snapshot tests catch visual regressions for reusable components.
Mistake: Writing mostly UI tests, producing a slow, flaky suite.
Follow-up: How do you keep UI tests stable? | What belongs in an integration test?

### How do you make code testable without a mocking framework? {intermediate}
Short: Depend on protocols and inject fakes or spies, with clocks and ids passed in.
Detail: Define small protocols at boundaries and write hand-made fakes that return configured results and record calls. Keep side effects at the edges, make state observable as values, and use closures for simple dependencies. Tools like Sourcery or macros can generate boilerplate if needed.
Mistake: Mocking every collaborator and asserting call order, which makes refactoring painful.
Follow-up: When is a fake better than a mock? | How do you test code that uses URLSession?

### How would you find and fix an intermittent crash that only appears in production? {advanced}
Short: Symbolicate the crash reports, look for patterns, reproduce with sanitizers and stress tests, then fix the root cause and add a regression test.
Detail: Group crashes by signature, check OS and device distributions and breadcrumbs. For memory corruption or races, run the suite under ASan and TSan and add stress tests with concurrency. Review recent changes and `@unchecked Sendable` uses. After the fix, ship behind a staged rollout and monitor with MetricKit or your crash tool.
Mistake: Adding a retry or a nil check that hides the symptom without finding the cause.
Follow-up: How does the main thread checker help? | What do jetsam terminations look like?
