---
id: sw-m04
module: sw-m04
title: Networking and Persistence
blurb: Talk to REST APIs with URLSession, Codable and async/await, design a testable networking layer, and store data with SwiftData, Core Data, SQLite, Keychain, UserDefaults and files, including offline support.
mins: 65
objectives: Call REST APIs with URLSession, async/await and Codable, with typed errors and retries | Design a testable networking architecture behind protocols | Choose between SwiftData, Core Data, SQLite, UserDefaults, Keychain and files for each kind of data | Build caching and offline behaviour with a clear source of truth
prereqs: sw-m03
links: URLSession | https://developer.apple.com/documentation/foundation/urlsession ;; Codable | https://developer.apple.com/documentation/swift/codable ;; SwiftData | https://developer.apple.com/documentation/swiftdata ;; Keychain services | https://developer.apple.com/documentation/security/keychain-services
---
## URLSession

`URLSession` is the Foundation API for HTTP, uploads, downloads and background transfers. It is the counterpart of `HttpClient` or `RestTemplate` in Spring, with sessions configured by a `URLSessionConfiguration`.

```swift
let config = URLSessionConfiguration.default
config.timeoutIntervalForRequest = 15
config.waitsForConnectivity = true
config.requestCachePolicy = .useProtocolCachePolicy
let session = URLSession(configuration: config)

var request = URLRequest(url: URL(string: "https://api.example.com/v1/orders")!)
request.httpMethod = "GET"
request.setValue("application/json", forHTTPHeaderField: "Accept")
request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")

let (data, response) = try await session.data(for: request)
guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
    throw APIError.badStatus((response as? HTTPURLResponse)?.statusCode ?? -1)
}
```

Key points: reuse one session (connection pooling), set timeouts, check the **HTTP status yourself** because non-2xx responses do not throw, use `download` tasks for big files and `background` configuration for transfers that continue when the app is suspended. App Transport Security requires HTTPS by default. Use a delegate for authentication challenges and certificate pinning.

## REST API integration

Map each endpoint to a typed function instead of scattering URL strings.

```swift
struct Endpoint<Response: Decodable> {
    let path: String
    var method = "GET"
    var query: [URLQueryItem] = []
    var body: Data?
}

extension Endpoint where Response == [Order] {
    static func orders(page: Int) -> Endpoint { Endpoint(path: "/v1/orders", query: [.init(name: "page", value: "\(page)")]) }
}

struct APIClient {
    let baseURL: URL
    let session: URLSession
    let decoder: JSONDecoder

    func send<R>(_ endpoint: Endpoint<R>) async throws -> R {
        var components = URLComponents(url: baseURL.appendingPathComponent(endpoint.path), resolvingAgainstBaseURL: false)!
        components.queryItems = endpoint.query.isEmpty ? nil : endpoint.query
        var request = URLRequest(url: components.url!)
        request.httpMethod = endpoint.method
        request.httpBody = endpoint.body
        let (data, response) = try await session.data(for: request)
        try validate(response, data: data)
        return try decoder.decode(R.self, from: data)
    }
}
```

Cover idempotency for retries (use idempotency keys for POSTs that create things), pagination (cursor or page), and versioning. Build query items with `URLComponents` so values are encoded correctly, never by string concatenation.

## Codable

`Codable` (`Encodable & Decodable`) maps Swift types to formats such as JSON; the compiler synthesises the code for you.

```swift
struct Order: Codable, Identifiable {
    let id: Int
    let status: Status
    let totalAmount: Decimal
    let createdAt: Date
    let items: [Item]

    enum Status: String, Codable { case pending, shipped, delivered }
    struct Item: Codable { let sku: String; let quantity: Int }
}

let decoder = JSONDecoder()
decoder.keyDecodingStrategy = .convertFromSnakeCase       // total_amount -> totalAmount
decoder.dateDecodingStrategy = .iso8601
```

Prefer `Decimal` or integer minor units for money, not `Double`. Provide `CodingKeys` when names differ and a custom `init(from:)` for unusual shapes. Synthesis fails when a property type is not Codable, which the compiler reports.

## JSON parsing

Real payloads are messy: optional fields, unknown enum values, polymorphic types and nested wrappers.

```swift
struct Product: Decodable {
    let id: String
    let name: String
    let discount: Int?                      // optional field: absent or null is fine
    let badge: Badge

    enum Badge: Decodable {
        case new, sale, unknown(String)
        init(from decoder: Decoder) throws {
            let raw = try decoder.singleValueContainer().decode(String.self)
            switch raw {
            case "new": self = .new
            case "sale": self = .sale
            default: self = .unknown(raw)             // forward-compatible with new server values
            }
        }
    }
}

struct Page<T: Decodable>: Decodable { let items: [T]; let nextCursor: String? }

// decoding errors name the key path
do { _ = try decoder.decode(Page<Product>.self, from: data) }
catch let DecodingError.keyNotFound(key, context) { print("missing", key.stringValue, context.codingPath) }
```

Make clients tolerant of additive server changes (unknown enum cases, extra fields) and strict on what you rely on. Decode on a background task when payloads are large. Log decoding errors with the path, but never log sensitive payloads.

## Async/await

Swift's structured concurrency makes networking sequential-looking and cancellable.

```swift
func loadDashboard() async throws -> Dashboard {
    async let profile = api.send(.profile)
    async let orders = api.send(.orders(page: 1))
    return try await Dashboard(profile: profile, orders: orders)     // run in parallel, fail together
}

@MainActor
final class OrdersViewModel: ObservableObject {
    @Published private(set) var state: LoadState<[Order]> = .idle
    private var loadTask: Task<Void, Never>?

    func load() {
        loadTask?.cancel()
        loadTask = Task {
            state = .loading
            do { state = .loaded(try await api.send(.orders(page: 1))) }
            catch is CancellationError { }
            catch { state = .failed(error) }
        }
    }
}
```

`async let` and `TaskGroup` run work in parallel; cancelling a task propagates to child tasks, and `URLSession` async methods respond to cancellation by throwing `URLError.cancelled`. Update UI state on the main actor. A later lesson covers actors and Sendable in depth.

## Combine

Combine is Apple's reactive framework (publishers, operators, subscribers). For one-shot requests async/await is simpler, but Combine remains useful for **streams of values over time**: text-field debouncing, `@Published` properties, notifications and timers.

```swift
final class SearchViewModel: ObservableObject {
    @Published var query = ""
    @Published private(set) var results: [Product] = []
    private var cancellables = Set<AnyCancellable>()

    init(api: ProductAPI) {
        $query
            .debounce(for: .milliseconds(300), scheduler: DispatchQueue.main)
            .removeDuplicates()
            .filter { $0.count >= 2 }
            .map { query in Task { try await api.search(query) } }   // simplified: bridge to async
            .sink { _ in }
            .store(in: &cancellables)
    }
}
```

Practical advice: keep the subscription's `AnyCancellable` alive, use `[weak self]` in `sink` closures, and prefer `AsyncSequence` for new code where possible; Combine is still supported but the platform direction favours Observation and async sequences. A later lesson explains Combine internals.

## Error handling

Model networking errors so the UI can react meaningfully.

```swift
enum APIError: Error, LocalizedError {
    case offline
    case timeout
    case unauthorized
    case server(status: Int, message: String?)
    case decoding(Error)
    case cancelled

    var errorDescription: String? {
        switch self {
        case .offline: "You appear to be offline."
        case .timeout: "The request timed out."
        case .unauthorized: "Please sign in again."
        case .server(let status, _): "Server error (\(status))."
        case .decoding: "We could not read the response."
        case .cancelled: nil
        }
    }

    static func map(_ error: Error) -> APIError {
        guard let urlError = error as? URLError else { return (error as? APIError) ?? .decoding(error) }
        switch urlError.code {
        case .notConnectedToInternet, .networkConnectionLost: return .offline
        case .timedOut: return .timeout
        case .cancelled: return .cancelled
        default: return .server(status: urlError.errorCode, message: urlError.localizedDescription)
        }
    }
}

func withRetry<T>(attempts: Int = 3, _ op: () async throws -> T) async throws -> T {
    var delay: UInt64 = 300_000_000
    for attempt in 1...attempts {
        do { return try await op() }
        catch let e as APIError where attempt < attempts && e.isRetryable {
            try await Task.sleep(nanoseconds: delay); delay *= 2         // exponential backoff
        }
    }
    fatalError("unreachable")
}
```

Retry only **idempotent** and transient failures (timeouts, 502 and 503), use backoff with jitter, honour `Retry-After`, never retry 4xx validation errors, and distinguish cancellation from failure so you do not show an error when the user navigates away.

## Networking architecture

Layer it like a Spring service stack:

```
View -> ViewModel -> Repository (protocol) -> APIClient (protocol) -> URLSession
                          |                         |
                    local store (cache)        interceptors: auth, logging, retry
```

```swift
protocol OrdersRepository {
    func orders() async throws -> [Order]
}

struct DefaultOrdersRepository: OrdersRepository {
    let api: APIClient
    let store: OrderStore
    func orders() async throws -> [Order] {
        let fresh = try await api.send(.orders(page: 1))
        try await store.save(fresh)
        return fresh
    }
}

protocol HTTPTransport { func data(for request: URLRequest) async throws -> (Data, URLResponse) }
extension URLSession: HTTPTransport {}
```

Inject a `HTTPTransport` so tests can fake responses without the network (or use `URLProtocol` stubs). Centralise cross-cutting concerns: attach auth tokens, refresh on 401 once (single flight, so concurrent requests share one refresh), log with redaction, and map errors. Keep DTOs (wire models) separate from domain models when the API and app model diverge.

## Core Data

**Core Data** is Apple's long-standing object graph and persistence framework (SQLite by default), with a managed object model, contexts, fetch requests, relationships, migrations and CloudKit sync via `NSPersistentCloudKitContainer`.

```swift
let container = NSPersistentContainer(name: "Shop")
container.loadPersistentStores { _, error in if let error { fatalError("\(error)") } }

let context = container.newBackgroundContext()
try await context.perform {
    let order = OrderEntity(context: context)
    order.id = 1
    order.status = "pending"
    try context.save()
}
let request = OrderEntity.fetchRequest()
request.predicate = NSPredicate(format: "status == %@", "pending")
request.sortDescriptors = [NSSortDescriptor(key: "createdAt", ascending: false)]
```

Rules: `viewContext` for UI on the main thread, background contexts for writes, never pass managed objects across threads (pass `NSManagedObjectID`), plan **lightweight migrations**, and fetch in batches. Core Data is mature and powerful but has a steeper learning curve, and it is the right choice when you must support older OS versions.

## SwiftData

**SwiftData** (iOS 17 and later) is the modern, Swift-native persistence layer built on the Core Data stack, using macros and Swift types for models.

```swift
import SwiftData

@Model
final class Note {
    var title: String
    var body: String
    var createdAt: Date
    @Relationship(deleteRule: .cascade) var attachments: [Attachment] = []
    init(title: String, body: String, createdAt: Date = .now) { self.title = title; self.body = body; self.createdAt = createdAt }
}

@main struct NotesApp: App {
    var body: some Scene {
        WindowGroup { NotesList() }
            .modelContainer(for: Note.self)
    }
}

struct NotesList: View {
    @Environment(\.modelContext) private var context
    @Query(sort: \Note.createdAt, order: .reverse) private var notes: [Note]
    var body: some View {
        List(notes) { Text($0.title) }
        Button("Add") { context.insert(Note(title: "New", body: "")) }
    }
}
```

`@Query` keeps views in sync, `#Predicate` builds type-safe filters, and CloudKit sync is available with constraints (for example optional or defaulted properties, no unique constraints on synced models). SwiftData is newer, so check its documentation for your minimum OS and its known limitations, and plan migrations with versioned schemas. Choose it for new iOS 17 or later apps with modest complexity.

## SQLite

Use SQLite directly when you need full SQL control, large datasets, shared cross-platform schemas or custom indexing. Options are the C API (verbose), and Swift wrappers such as **GRDB** or SQLite.swift (third-party), or the SQLite engine that Core Data and SwiftData use.

```swift
// Illustrative GRDB-style code; verify the API against the library version you adopt.
struct OrderRecord: Codable, FetchableRecord, PersistableRecord { var id: Int64; var status: String }
try dbQueue.write { db in try OrderRecord(id: 1, status: "pending").insert(db) }
let pending = try dbQueue.read { db in try OrderRecord.filter(Column("status") == "pending").fetchAll(db) }
```

Use WAL mode for concurrency, parameterised queries (never string-concatenated SQL), explicit migrations and indexes on query columns. Coming from Java, treat this like JDBC with a thin mapper.

## Keychain

The **Keychain** stores small secrets (tokens, passwords, keys) encrypted by the system, optionally protected by biometrics or the device passcode, and it can persist across app reinstalls.

```swift
enum KeychainError: Error { case unexpectedStatus(OSStatus) }

struct Keychain {
    func save(_ data: Data, account: String, service: String = "com.example.app") throws {
        let query: [String: Any] = [kSecClass as String: kSecClassGenericPassword,
                                    kSecAttrService as String: service,
                                    kSecAttrAccount as String: account]
        SecItemDelete(query as CFDictionary)
        var attrs = query
        attrs[kSecValueData as String] = data
        attrs[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        let status = SecItemAdd(attrs as CFDictionary, nil)
        guard status == errSecSuccess else { throw KeychainError.unexpectedStatus(status) }
    }
    func read(account: String, service: String = "com.example.app") throws -> Data? {
        let query: [String: Any] = [kSecClass as String: kSecClassGenericPassword,
                                    kSecAttrService as String: service,
                                    kSecAttrAccount as String: account,
                                    kSecReturnData as String: true, kSecMatchLimit as String: kSecMatchLimitOne]
        var item: CFTypeRef?
        let status = SecItemCopyMatching(query as CFDictionary, &item)
        if status == errSecItemNotFound { return nil }
        guard status == errSecSuccess else { throw KeychainError.unexpectedStatus(status) }
        return item as? Data
    }
}
```

Choose the accessibility class deliberately (`...ThisDeviceOnly` prevents migration to other devices via backup). Use the Keychain for refresh tokens and keys, never `UserDefaults`. The raw API is verbose, so wrap it once.

## UserDefaults

`UserDefaults` stores small preferences (flags, last-selected tab, onboarding done) in a property list. It is not encrypted and not for secrets or large data.

```swift
extension UserDefaults {
    var hasSeenOnboarding: Bool {
        get { bool(forKey: "hasSeenOnboarding") }
        set { set(newValue, forKey: "hasSeenOnboarding") }
    }
}

struct SettingsView: View {
    @AppStorage("notificationsEnabled") private var notifications = true       // SwiftUI binding to UserDefaults
    var body: some View { Toggle("Notifications", isOn: $notifications) }
}
```

Use an **App Group** suite (`UserDefaults(suiteName:)`) to share preferences with extensions and widgets. Registering defaults and keeping keys as constants avoids typos.

## FileManager

`FileManager` reads and writes files in the app sandbox: Documents (user data, backed up), Application Support (app data), Caches (re-creatable, can be purged by the system) and tmp.

```swift
let dir = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
let fileURL = dir.appendingPathComponent("drafts.json")
try JSONEncoder().encode(drafts).write(to: fileURL, options: [.atomic, .completeFileProtection])
let loaded = try JSONDecoder().decode([Draft].self, from: Data(contentsOf: fileURL))

var values = URLResourceValues(); values.isExcludedFromBackup = true
var mutable = fileURL; try mutable.setResourceValues(values)       // keep large re-downloadable data out of backups
```

Use `.atomic` writes to avoid half-written files, **file protection** classes for sensitive content, and do file I/O off the main actor. Store large binaries (images, videos) as files and keep only their paths or identifiers in the database.

## Caching

Caching trades freshness for speed and offline resilience.

- **HTTP caching:** `URLCache` and `Cache-Control` and ETag headers handled by URLSession's cache policy.
- **In-memory:** `NSCache` for decoded images and objects (auto-evicts under memory pressure, thread-safe).
- **Disk:** a cache directory with size and age limits, or the database.
- **Strategies:** cache-first with refresh (show stale instantly, update in the background), network-first with fallback, and time-to-live per resource.

```swift
actor ImageCache {
    private let memory = NSCache<NSURL, UIImage>()
    func image(for url: URL, loader: @Sendable (URL) async throws -> UIImage) async throws -> UIImage {
        if let hit = memory.object(forKey: url as NSURL) { return hit }
        let image = try await loader(url)
        memory.setObject(image, forKey: url as NSURL)
        return image
    }
}
```

Deduplicate in-flight requests for the same key, downsample large images before caching, and define invalidation (logout clears user data, version bump clears schema-dependent caches). The hardest part is invalidation, so keep rules simple.

## Offline applications

An offline-capable app treats the **local database as the source of truth** for the UI, and the network as a synchroniser.

```swift
protocol OrderSync {
    func refresh() async                 // pull remote changes into the store
    func flushOutbox() async             // push queued local changes
}

struct PendingMutation: Codable, Identifiable {
    let id: UUID             // idempotency key sent to the server
    let kind: String
    let payload: Data
    var attempts = 0
}
```

Design points:

- The UI observes the local store (`@Query` or fetch publishers), so it works with no connection.
- Writes go to the store immediately (optimistic) and into an **outbox** of mutations with idempotency keys; a sync loop retries with backoff when `NWPathMonitor` reports connectivity.
- Conflict policy: last-writer-wins with server timestamps, field-level merges, or user resolution for important data.
- Show sync state (pending, failed) so users trust the app.
- Use background tasks (`BGTaskScheduler`) for opportunistic sync, and design for partial failure.

This is eventual consistency applied on a phone: the server stays authoritative, and the device converges.

## Summary

Use `URLSession` with async/await, one shared session, explicit status checks and a typed `APIClient` behind protocols so tests can fake it. Decode with `Codable` using tolerant models, represent errors as an enum, and retry only transient, idempotent failures. Store structured data in SwiftData (iOS 17 and later) or Core Data, use SQLite wrappers for SQL control, secrets in the Keychain, preferences in `UserDefaults`, and blobs in files. Cache deliberately and build offline apps with the local store as truth plus an outbox and a sync loop.

## Knowledge check

### Does `URLSession.data(for:)` throw for a 404 response?
- Yes, always
- Only on iOS 17
- [x] No, you must inspect the HTTP status code yourself
- Only when the body is empty
Why: Transport errors throw, but HTTP error statuses are returned as responses.

### Where should a refresh token be stored?
- UserDefaults
- A plist in the bundle
- [x] The Keychain
- NSCache
Why: The Keychain is encrypted and access-controlled. UserDefaults is plain and unsuitable for secrets.

### Why decode unknown enum values into an `unknown` case?
- To save memory
- To speed up decoding
- [x] So older app versions keep working when the server adds new values
- To avoid using Codable
Why: Forward compatibility prevents decoding failures from additive server changes.

### What is the main idea of an offline-first app?
- Always read from the network
- Disable the UI without a connection
- [x] The UI reads from a local store that is synchronised with the server in the background
- Store everything in UserDefaults
Why: The local database is the source of truth for the UI, and a sync process reconciles it with the server.

### Which operations are safe to retry automatically?
- Any request that returned 400
- Non-idempotent writes without keys
- [x] Idempotent requests that failed with transient errors, with backoff
- Login with a wrong password
Why: Retrying non-idempotent requests can duplicate effects, and client errors will not fix themselves.

## Exercises

### Decode an API response {easy}
Write `Codable` models and decode this JSON: `{"id":7,"title":"Pen","price_cents":1250,"tags":["office"]}`.
Input: the JSON above
Expected: a `Product` with `priceCents == 1250`
Complexity: O(n) in payload size.
Hint: `.convertFromSnakeCase`.
Solution:
```swift
struct Product: Codable { let id: Int; let title: String; let priceCents: Int; let tags: [String] }

let json = #"{"id":7,"title":"Pen","price_cents":1250,"tags":["office"]}"#.data(using: .utf8)!
let decoder = JSONDecoder()
decoder.keyDecodingStrategy = .convertFromSnakeCase
let product = try decoder.decode(Product.self, from: json)
```
Explain: The snake-case strategy maps `price_cents` to `priceCents`. Money is stored in integer minor units to avoid floating-point errors. Reference code, not executed here.

### Retry with exponential backoff {medium}
Implement `retrying(maxAttempts:initialDelay:operation:)` that retries only on `URLError.timedOut` and `.networkConnectionLost`, doubles the delay, and stops when the task is cancelled.
Input: an operation that fails twice then succeeds
Expected: returns the value after about 3 attempts
Complexity: O(attempts).
Hint: `Task.sleep` throws when cancelled.
Solution:
```swift
func retrying<T>(maxAttempts: Int = 3, initialDelay: Duration = .milliseconds(300),
                 operation: () async throws -> T) async throws -> T {
    var delay = initialDelay
    var attempt = 1
    while true {
        do { return try await operation() }
        catch let error as URLError where attempt < maxAttempts && (error.code == .timedOut || error.code == .networkConnectionLost) {
            try await Task.sleep(for: delay)            // throws CancellationError if cancelled
            delay = delay * 2
            attempt += 1
        }
    }
}
```
Explain: Only transient transport errors match the `catch` pattern, so every other error propagates immediately. Sleeping with `Task.sleep` makes the retry loop cancellable. Add jitter in production to avoid synchronised retries. Reference code, not executed here.

### Single-flight token refresh {hard}
Many concurrent requests receive 401. Write an actor `TokenStore` whose `refreshedToken()` triggers exactly one refresh call and shares the result with all waiters.
Input: 10 concurrent callers
Expected: the refresh function is called once
Complexity: O(1) per caller.
Hint: Keep the in-flight `Task` in the actor.
Solution:
```swift
actor TokenStore {
    private var refreshTask: Task<String, Error>?
    private let refresh: @Sendable () async throws -> String

    init(refresh: @escaping @Sendable () async throws -> String) { self.refresh = refresh }

    func refreshedToken() async throws -> String {
        if let task = refreshTask { return try await task.value }      // join the refresh in progress
        let task = Task { try await refresh() }
        refreshTask = task
        defer { refreshTask = nil }
        return try await task.value
    }
}
```
Explain: The actor serialises access, so the second caller sees the stored task and awaits the same result. Clearing the task in `defer` allows later refreshes. Note that actor reentrancy lets other callers run while one awaits, which is exactly why the task is stored before awaiting. Reference code, not executed here.

## Interview

### How would you design the networking layer of an iOS app? {beginner}
Short: A protocol-based API client over URLSession with typed endpoints, Codable models and mapped errors, injected into repositories.
Detail: Define a transport protocol, an `APIClient` that builds requests and validates responses, typed endpoints, an error enum, and repositories that combine the API with local storage. Cross-cutting behaviour (auth headers, logging, retry) lives in one place. Tests inject a fake transport.
Mistake: Calling `URLSession.shared` from view models, which makes testing and policy changes hard.
Follow-up: How do you handle token refresh? | How do you test the layer?

### SwiftData, Core Data or SQLite: how do you choose? {intermediate}
Short: SwiftData for new iOS 17 or later apps with moderate needs, Core Data for older OS support or proven complexity, SQLite wrappers for SQL control or shared schemas.
Detail: SwiftData offers the simplest Swift-native API and SwiftUI integration but is newer, so evaluate its maturity and constraints for your use case. Core Data is battle-tested with rich migration and CloudKit options. A direct SQLite approach (GRDB) gives explicit SQL, performance tuning and control, at the cost of writing more code. Consider team knowledge, minimum OS, sync needs and dataset size.
Mistake: Choosing a store by trend rather than constraints such as OS support and sync.
Follow-up: How do you migrate schemas? | How do you share data with a widget?

### How do you design an offline-first feature with sync? {advanced}
Short: Local store as truth, optimistic writes into an outbox with idempotency keys, a retrying sync loop and an explicit conflict policy.
Detail: The UI observes the database. User actions write locally and enqueue mutations. A sync engine pushes when connected, pulls deltas using cursors or timestamps, applies server responses in transactions and resolves conflicts per entity type. Surface pending and failed states, bound the outbox, handle schema migrations and logout wipes, and test with network conditioning and airplane-mode scenarios.
Mistake: Mirroring the network directly into the UI and treating the cache as an afterthought.
Follow-up: How would you resolve conflicting edits? | How do you sync in the background?
