---
id: sw-m05
module: sw-m05
title: iOS Application Architecture
blurb: Architecture patterns for iOS mapped to Spring layering: MVC, MVVM, Clean Architecture, VIPER, Coordinators, Repositories, dependency injection, SOLID, modular and testable design.
mins: 55
objectives: Compare MVC, MVVM, Clean Architecture and VIPER and choose by team and app size | Apply Coordinator and Repository patterns and inject dependencies through protocols | Use protocol-oriented programming and SOLID to keep layers decoupled | Split an app into modules that are independently buildable and testable
prereqs: sw-m04
links: Swift Package Manager | https://www.swift.org/package-manager/ ;; Managing model data in SwiftUI | https://developer.apple.com/documentation/swiftui/managing-model-data-in-your-app ;; Swift book: protocols | https://docs.swift.org/swift-book/documentation/the-swift-programming-language/protocols/ ;; Testing | https://developer.apple.com/documentation/xcode/testing
---
## MVC

Apple's classic **Model-View-Controller**: the Model holds data and rules, the View displays, and the Controller (`UIViewController`) mediates. In practice UIKit view controllers absorb networking, formatting, navigation and state, giving the well-known "Massive View Controller".

Mapping from Spring MVC: the controller in Spring is thin and delegates to services, whereas a `UIViewController` is also the view lifecycle owner. The lesson from Spring is to **keep controllers thin** and move logic into testable objects.

```swift
final class OrdersViewController: UIViewController {
    private let tableView = UITableView()
    private var orders: [Order] = []
    override func viewDidLoad() {
        super.viewDidLoad()
        Task { orders = (try? await api.orders()) ?? []; tableView.reloadData() }   // logic in the controller: hard to test
    }
}
```

MVC is acceptable for small screens, but it scales badly without extracting logic.

## MVVM

**Model-View-ViewModel** separates presentation logic from the view. The ViewModel exposes **state and actions**, the View renders state and forwards user intent, and the ViewModel has no UIKit or SwiftUI view types so it can be unit-tested.

```swift
@MainActor @Observable
final class OrdersViewModel {
    enum State { case idle, loading, loaded([OrderRow]), failed(String) }
    private(set) var state: State = .idle
    private let repository: OrdersRepository
    init(repository: OrdersRepository) { self.repository = repository }

    func load() async {
        state = .loading
        do { state = .loaded(try await repository.orders().map(OrderRow.init)) }
        catch { state = .failed(error.localizedDescription) }
    }
}

struct OrdersView: View {
    @State var viewModel: OrdersViewModel
    var body: some View {
        content.task { await viewModel.load() }
    }
    @ViewBuilder private var content: some View {
        switch viewModel.state {
        case .idle, .loading: ProgressView()
        case .loaded(let rows): List(rows) { Text($0.title) }
        case .failed(let message): Text(message)
        }
    }
}
```

MVVM fits SwiftUI naturally because bindings and observation connect view and state. The common pitfall is a ViewModel that grows into a god object; keep business rules in domain types and services.

## Clean Architecture

**Clean Architecture** organises code in concentric layers with dependencies pointing **inwards**: Presentation (views, view models), Domain (entities, use cases, repository protocols) and Data (API, database, mappers).

```
Presentation  ->  Domain  <-  Data
(SwiftUI, VM)    (Entities, UseCases,    (APIClient, DB,
                  Repository protocols)   RepositoryImpl)
```

```swift
// Domain: no framework imports beyond Foundation
protocol OrdersRepository { func orders() async throws -> [Order] }
struct GetRecentOrders {
    let repository: OrdersRepository
    func callAsFunction() async throws -> [Order] {
        try await repository.orders().sorted { $0.createdAt > $1.createdAt }.prefix(20).map { $0 }
    }
}
// Data: implements the protocol
struct RemoteOrdersRepository: OrdersRepository { let api: APIClient; func orders() async throws -> [Order] { try await api.send(.orders(page: 1)) } }
```

This is the same idea as hexagonal or layered Spring architecture: domain independent of Spring Data and web frameworks. Benefits: testable rules, replaceable infrastructure. Cost: more types and mapping, which is overkill for simple CRUD screens. Use **use cases** only where they carry real logic.

## VIPER

**VIPER** splits a screen into View, Interactor (business logic), Presenter (formatting, view logic), Entity and Router (navigation), with protocols between them.

```swift
protocol OrdersViewOutput { func viewDidLoad(); func didSelect(order: Order) }
protocol OrdersInteractorInput { func fetchOrders() }
protocol OrdersRouterInput { func showDetail(for order: Order) }
```

It gives very strict separation and testability for large teams with many screens, but generates a lot of boilerplate (five or more files per screen). With SwiftUI and Observation, many teams prefer MVVM plus coordinators or routers and use VIPER only where an organisation already standardised on it.

## Coordinator Pattern

A **Coordinator** owns navigation flow, so view models and views do not know what comes next.

```swift
protocol Coordinator: AnyObject { func start() }

final class CheckoutCoordinator: Coordinator {
    private let nav: UINavigationController
    private let services: Services
    var onFinish: (() -> Void)?

    init(nav: UINavigationController, services: Services) { self.nav = nav; self.services = services }
    func start() { showAddress() }

    private func showAddress() {
        let vm = AddressViewModel(services: services) { [weak self] in self?.showPayment() }
        nav.pushViewController(UIHostingController(rootView: AddressView(viewModel: vm)), animated: true)
    }
    private func showPayment() { /* ... */ }
}
```

In pure SwiftUI the coordinator becomes a **router object** that owns the `NavigationStack` path and sheet state (see the navigation lesson). Benefits: reusable screens, deep links in one place, and simpler view models.

## Repository Pattern

A **Repository** hides where data comes from (network, database, cache) behind a domain-oriented interface, exactly like Spring Data repositories plus a cache.

```swift
protocol ProductRepository {
    func product(id: String) async throws -> Product
    func search(_ query: String) async throws -> [Product]
}

final class CachingProductRepository: ProductRepository {
    private let remote: ProductRemoteDataSource
    private let local: ProductLocalDataSource
    func product(id: String) async throws -> Product {
        if let cached = try await local.product(id: id), !cached.isStale { return cached.value }
        let fresh = try await remote.product(id: id)
        try await local.save(fresh)
        return fresh
    }
    func search(_ q: String) async throws -> [Product] { try await remote.search(q) }
}
```

The caller does not know about caching or DTOs. Keep repositories focused on one aggregate and keep policy (staleness, retries) inside them.

## Dependency Injection

Swift apps normally use **constructor injection with protocols**, optionally with a small container at the composition root. No reflection-based container is needed.

```swift
struct AppDependencies {
    let api: APIClient
    let orders: OrdersRepository
    let analytics: Analytics
    static func live() -> AppDependencies {
        let api = APIClient.live
        return .init(api: api, orders: RemoteOrdersRepository(api: api), analytics: FirebaseAnalytics())
    }
    static func preview() -> AppDependencies { .init(api: .stub, orders: FakeOrdersRepository(), analytics: NoopAnalytics()) }
}

@main struct ShopApp: App {
    private let deps = AppDependencies.live()
    var body: some Scene { WindowGroup { RootView(deps: deps) } }
}
```

Options: initialiser injection (default, explicit), the SwiftUI environment (for view trees), property wrappers or libraries such as swift-dependencies (third-party, convenient overrides for tests and previews). Avoid global singletons for anything with behaviour, and avoid service locators that hide dependencies. Same principle as Spring's constructor injection.

## Protocol-oriented programming

Prefer **protocols and composition** over class inheritance: define capabilities, provide default behaviour with extensions, and use value types.

```swift
protocol Identifiable2 { var id: String { get } }
protocol Persistable { associatedtype Model; func save(_ m: Model) async throws }

protocol Logging { func log(_ message: String) }
extension Logging { func log(_ message: String) { print("[\(type(of: self))] \(message)") } }

struct OrderService: Logging { func place() { log("placing") } }

func store<R: ProductRepository>(_ repo: R) { }        // generic: static dispatch, can be specialised
func store(any repo: any ProductRepository) { }        // existential: dynamic, flexible, slight cost
```

Use `some` or generics when the concrete type is fixed per call site (faster, keeps type information) and `any` for heterogeneous collections. Avoid protocol explosion: introduce a protocol at a real boundary (network, storage, clock), not for every class.

## SOLID

- **Single responsibility:** a view model formats and coordinates; networking and storage live elsewhere.
- **Open/closed:** add behaviour by new conformances (a new payment method type), not by editing a growing `switch`.
- **Liskov substitution:** any `ProductRepository` should behave interchangeably (a fake that throws on every call is a design smell).
- **Interface segregation:** small protocols (`OrderReading`, `OrderWriting`) instead of one huge `OrderService`.
- **Dependency inversion:** high-level code depends on protocols; composition root wires concrete types.

```swift
protocol PaymentMethod { func pay(_ amount: Money) async throws -> Receipt }
struct CardPayment: PaymentMethod { func pay(_ amount: Money) async throws -> Receipt { /* ... */ Receipt() } }
struct UPIPayment: PaymentMethod { func pay(_ amount: Money) async throws -> Receipt { /* ... */ Receipt() } }
func checkout(using method: some PaymentMethod, total: Money) async throws { _ = try await method.pay(total) }
```

SOLID is a guide for managing change, not a goal in itself. Do not add layers before there is a variation point.

## Modular architecture

Split the app into **Swift Package** or framework modules with explicit dependencies, which improves build times, ownership and enforced boundaries (`internal` is module-private).

```
App target (composition root, Info.plist)
 |- Features/  OrdersFeature, CheckoutFeature, ProfileFeature   (UI + view models)
 |- Core/      Networking, Persistence, DesignSystem, Analytics (no feature knowledge)
 |- Domain/    Models, repository protocols
```

```swift
// Package.swift
let package = Package(
    name: "OrdersFeature",
    platforms: [.iOS(.v17)],
    products: [.library(name: "OrdersFeature", targets: ["OrdersFeature"])],
    dependencies: [],
    targets: [
        .target(name: "OrdersFeature", dependencies: ["Domain", "DesignSystem"]),
        .testTarget(name: "OrdersFeatureTests", dependencies: ["OrdersFeature"])
    ]
)
```

Rules: features depend on Core and Domain, not on each other (communicate through protocols or routes defined in a shared module), keep the dependency graph acyclic, and mark only intended APIs `public`. Splitting too early creates overhead, so modularise when build times, team size or reuse justify it.

## Testable architecture

Design so that **time, network, storage and randomness are injectable**.

```swift
protocol Clock2 { var now: Date { get } }
struct SystemClock: Clock2 { var now: Date { .now } }

@MainActor
final class CheckoutViewModelTests: XCTestCase {
    func testPlaceOrderShowsReceipt() async throws {
        let repo = FakeOrdersRepository(result: .success(.sample))
        let vm = CheckoutViewModel(repository: repo, clock: FixedClock(Date(timeIntervalSince1970: 0)))
        await vm.placeOrder()
        XCTAssertEqual(vm.state, .done(receiptID: "R1"))
        XCTAssertEqual(repo.placedOrders.count, 1)
    }
}
```

Guidelines: view models take protocols, state is a value (enum or struct) that tests can compare, async functions are awaitable (not fire-and-forget), and side effects (analytics, navigation) go through injected closures or services. Keep views thin enough that previews and a few UI tests cover them. Choose an architecture by team size and complexity: small apps do well with SwiftUI plus `@Observable` view models and repositories, and larger ones add modules and clean layering.

## Summary

MVC is the UIKit default but breeds massive controllers; MVVM fits SwiftUI by exposing testable state; Clean Architecture and VIPER add strict layering at the cost of boilerplate. Coordinators or routers own navigation, repositories hide data sources, and constructor injection with protocols at a composition root replaces reflective DI containers. Apply SOLID where change happens, prefer protocol-oriented design, modularise with Swift Packages when scale demands, and inject clocks, networks and stores so logic is easy to test.

## Knowledge check

### What is the main problem MVVM solves compared with typical UIKit MVC?
- It removes the need for models
- It makes views faster
- [x] It moves presentation logic out of the view controller into a testable view model
- It replaces the network layer
Why: A view model has no UI framework dependencies, so its logic can be unit-tested.

### In Clean Architecture which direction do dependencies point?
- Outwards, toward frameworks
- Randomly
- [x] Inwards, toward the domain
- Only between views
Why: The domain defines protocols, and outer layers such as data and presentation depend on them.

### What does a Coordinator manage?
- Database migrations
- Memory
- [x] Navigation flow between screens
- Network retries
Why: It decouples screens from knowing what comes next, supporting reuse and deep links.

### Why prefer constructor injection with protocols?
- It is required by the compiler
- It avoids all testing
- [x] Dependencies are explicit and can be replaced with fakes in tests and previews
- It removes the need for a composition root
Why: Explicit dependencies make behaviour visible and substitutable.

### When is splitting an app into modules most justified?
- Always, from the first commit
- Never
- [x] When build times, team ownership or reuse make boundaries worth the overhead
- Only for Objective-C code
Why: Modules enforce boundaries but add configuration, so apply them when the benefits are real.

## Exercises

### Make a view model testable {easy}
A view model calls `URLSession.shared` directly. Introduce a protocol so a test can supply fake data.
Input: a fake returning two orders
Expected: the view model state becomes `.loaded` with two rows
Complexity: O(1).
Hint: Inject a repository protocol through the initialiser.
Solution:
```swift
protocol OrdersRepository { func orders() async throws -> [Order] }

@MainActor @Observable
final class OrdersViewModel {
    private(set) var rows: [Order] = []
    private let repository: OrdersRepository
    init(repository: OrdersRepository) { self.repository = repository }
    func load() async { rows = (try? await repository.orders()) ?? [] }
}

struct FakeOrders: OrdersRepository {
    func orders() async throws -> [Order] { [.sample, .sample] }
}
```
Explain: The view model now depends on an abstraction, so a test passes `FakeOrders` and asserts on `rows`. Swallowing the error with `try?` is only for brevity, and production code would model a failed state. Reference code, not executed here.

### Router with deep link {medium}
Create a `Router` with a route enum and a function that converts a URL `myapp://orders/42` into a path.
Input: `myapp://orders/42`
Expected: `[.orders, .order(42)]`
Complexity: O(segments).
Hint: Parse `URLComponents` host and path.
Solution:
```swift
enum Route: Hashable { case orders, order(Int), settings }

@Observable final class Router {
    var path: [Route] = []

    func open(_ url: URL) {
        guard url.scheme == "myapp", let host = url.host else { return }
        let parts = url.pathComponents.filter { $0 != "/" }
        switch (host, parts.first.flatMap(Int.init)) {
        case ("orders", let id?): path = [.orders, .order(id)]
        case ("orders", nil): path = [.orders]
        case ("settings", _): path = [.settings]
        default: break                       // ignore unknown links safely
        }
    }
}
```
Explain: Centralising deep-link parsing in the router keeps views unaware of URLs. Unknown or malformed links are ignored, because external input must never crash the app. Reference code, not executed here.

### Break a dependency cycle between modules {hard}
Features `Orders` and `Profile` both need to open each other's screens, causing a cyclic package dependency. Redesign it.
Input: `Orders` -> `Profile` and `Profile` -> `Orders`
Expected: an acyclic graph
Complexity: not applicable.
Hint: Depend on a shared protocol or route module.
Solution:
```swift
// SharedRoutes module (no UI)
public enum AppRoute: Hashable { case order(Int), profile(String) }
public protocol Navigating { func navigate(to route: AppRoute) }

// Orders module: depends on SharedRoutes only
public struct OrderRow: View {
    @Environment(\.navigator) private var navigator
    public var body: some View { Button("Seller") { navigator.navigate(to: .profile("seller-9")) } }
}
// Profile module: depends on SharedRoutes only; the App target wires route -> concrete screen
```
Explain: Features communicate through a lower-level contract (routes and a navigation protocol) and the app target, the composition root, maps routes to screens. Dependencies point downwards to the shared module, which removes the cycle. Reference code, not executed here.

## Interview

### How would you pick an architecture for a new SwiftUI app? {beginner}
Short: Start with SwiftUI, `@Observable` view models and repositories behind protocols, and add layers when complexity demands.
Detail: Define state as values, inject dependencies from a composition root, keep navigation as data in a router, and write unit tests for view models. Introduce Clean Architecture use cases or modules when business rules or team size grow.
Mistake: Starting with VIPER for a five-screen app.
Follow-up: When would you add use cases? | How do you share state between screens?

### Compare MVVM and Clean Architecture. {intermediate}
Short: MVVM structures the presentation layer; Clean Architecture structures the whole app by dependency direction, and they are often combined.
Detail: MVVM answers where view state and logic live. Clean Architecture adds domain and data layers with inward dependencies, giving independent business rules and swappable infrastructure. Use MVVM within the presentation layer of a clean design. The extra mapping and indirection is only worth it when the domain is non-trivial.
Mistake: Treating them as alternatives instead of different scopes.
Follow-up: Where do use cases live? | How do you avoid anaemic domain models?

### How do you modularise a large iOS codebase safely? {advanced}
Short: Layered Swift Packages with an acyclic graph, public APIs kept small, a composition root, and gradual extraction behind protocols.
Detail: Identify seams, extract core modules first (networking, design system), then features, with interface modules that define contracts. Enforce rules in CI (dependency checks), keep `public` minimal, and measure build times. Use previews and example apps per feature module for fast iteration. Migrate incrementally to avoid long-lived branches.
Mistake: Creating dozens of tiny modules with unclear ownership, which hurts build performance and clarity.
Follow-up: How do you handle shared models? | What are the downsides of static versus dynamic linking?
