---
id: modern-patterns
title: Modern & Enterprise Patterns (DI, Repository, Null Object, Specification, Object Pool, Producer–Consumer)
summary: The non-GoF patterns that show up constantly in Spring codebases and LLD rounds.
---
## Dependency Injection (Inversion of Control)

Objects receive their dependencies instead of creating them. The principle is [[solid-principles|Dependency Inversion]]; DI is the mechanism.

```java
@Service
public class BookingService {
    private final SeatRepository seats;           // interfaces
    private final PaymentGateway payments;
    private final Clock clock;
    public BookingService(SeatRepository seats, PaymentGateway payments, Clock clock) {   // constructor injection
        this.seats = seats; this.payments = payments; this.clock = clock;
    }
}
```

Prefer **constructor injection** (immutable, required dependencies explicit, easy to test without Spring). Field injection hides dependencies and blocks immutability. In LLD rounds without Spring, wire objects in `main` (a "composition root").

## Repository

Mediates between the domain and data mapping using a collection-like interface; hides storage details.

```java
public interface BookRepository {
    Optional<Book> findById(String isbn);
    List<Book> findByAuthor(String author);
    void save(Book book);
}
public final class InMemoryBookRepository implements BookRepository {
    private final Map<String, Book> store = new ConcurrentHashMap<>();
    public Optional<Book> findById(String isbn) { return Optional.ofNullable(store.get(isbn)); }
    public List<Book> findByAuthor(String a) { return store.values().stream().filter(b -> b.author().equals(a)).toList(); }
    public void save(Book b) { store.put(b.isbn(), b); }
}
```

Use in every machine-coding round: services depend on repository interfaces; the in-memory implementation can later become Spring Data JPA.

## Null Object

Provide a do-nothing implementation instead of `null`, removing null checks.

```java
public interface DiscountPolicy { Money apply(Money total); DiscountPolicy NONE = total -> total; }
Money payable = coupon.map(Coupon::policy).orElse(DiscountPolicy.NONE).apply(cartTotal);
```

Also: `Collections.emptyList()`, no-op loggers, `Optional`.

## Specification

Encapsulate business rules as composable predicates (DDD). Great for filtering/search criteria and eligibility rules.

```java
@FunctionalInterface
public interface Spec<T> {
    boolean isSatisfiedBy(T t);
    default Spec<T> and(Spec<T> o) { return t -> isSatisfiedBy(t) && o.isSatisfiedBy(t); }
    default Spec<T> or(Spec<T> o)  { return t -> isSatisfiedBy(t) || o.isSatisfiedBy(t); }
    default Spec<T> not()          { return t -> !isSatisfiedBy(t); }
}
Spec<Loan> eligibleForTopUp = ((Spec<Loan>) l -> l.emisPaid() >= 12)
        .and(l -> l.overdueDays() == 0)
        .and(l -> l.outstanding().lessThan(Money.ofRupees(500_000)));
```

Spring Data JPA's `Specification<T>` builds SQL `WHERE` clauses the same way.

## Object Pool

Reuse expensive objects (connections, threads, buffers) instead of creating and destroying them.

- Examples: HikariCP connection pool, thread pools (`ExecutorService`), Netty `ByteBuf` pools.
- Concerns: bounded size, borrow timeout, validation on borrow/return, leak detection, reset state on return.
- Don't pool cheap objects — the JVM allocates short-lived objects very efficiently.

## Producer–Consumer

Decouple producers from consumers with a bounded buffer; the basis of loggers, schedulers, pipelines.

```java
BlockingQueue<Task> queue = new ArrayBlockingQueue<>(1_000);
ExecutorService consumers = Executors.newFixedThreadPool(4);
for (int i = 0; i < 4; i++) consumers.submit(() -> {
    while (!Thread.currentThread().isInterrupted()) {
        Task t = queue.take();                     // blocks when empty
        t.run();
    }
    return null;
});
queue.put(new Task(...));                          // blocks when full → natural backpressure
```

## Others worth naming

| Pattern | One-liner |
|---|---|
| Unit of Work | Track changes in a business transaction and commit them together (JPA persistence context) |
| Data Transfer Object | Carry data across boundaries without behaviour (API request/response records) |
| Value Object | Immutable, equality by value (`Money`, `Email`) |
| Aggregate | Consistency boundary with a root entity (DDD) |
| Domain Event | Record that something happened in the domain (`OrderPlaced`) |
| Circuit Breaker, Retry, Bulkhead | Resilience patterns — see [[resilience-patterns]] |
| Thread-per-request vs event loop | Concurrency architectures (Spring MVC vs WebFlux; virtual threads blur the line) |
| Hexagonal / Ports & Adapters | Domain core with ports (interfaces) and adapters (web, DB, messaging) at the edges |
