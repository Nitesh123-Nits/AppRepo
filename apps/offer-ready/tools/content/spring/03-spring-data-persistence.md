title: Spring Data and Persistence
blurb: JPA and Hibernate internals, the N+1 problem, locking, @Transactional internals, propagation, isolation and connection pooling.
group: Spring

## JPA vs Hibernate, and the entity lifecycle
id: jpa-hibernate-entity-lifecycle
level: Medium
time: 8
tags: jpa, hibernate, entity lifecycle, transient, managed, detached
related: jpa-persistence-context, jpa-dirty-checking

### Quick
JPA is the specification (`EntityManager`, annotations); Hibernate is the most common implementation; Spring Data JPA adds repositories on top. Entity states: **transient** (new, not tracked) → **managed** (in a persistence context, changes tracked) → **detached** (context closed or cleared) → **removed** (scheduled for delete).

### Explanation
**JPA** (Jakarta Persistence API) is a **specification**: a set of interfaces and annotations (`@Entity`, `EntityManager`, JPQL) for mapping Java objects to relational tables. **Hibernate** is the most popular **implementation** of that spec (others: EclipseLink). **Spring Data JPA** sits on top and generates repository implementations (`findByEmail`) for you.

**Entity lifecycle states** (relative to a persistence context, i.e. the current `EntityManager`/transaction):
| State | Meaning | How you get there |
|---|---|---|
| **Transient (new)** | Plain object, not tracked, no DB row | `new Order()` |
| **Managed (persistent)** | Tracked by the persistence context; changes are saved automatically at flush | `persist()`, `find()`, query results, `merge()` returns a managed copy |
| **Detached** | Has an identity/DB row but is no longer tracked | Transaction/context closed, `detach()`, `clear()`, serialised to another layer |
| **Removed** | Scheduled for deletion at flush | `remove()` on a managed entity |

**Why it matters**
- Changing a **managed** entity's fields inside a transaction updates the database without calling `save()` (dirty checking).
- Changing a **detached** entity does nothing until you `merge()` it, which copies its state onto a managed instance (and can overwrite concurrent changes).
- Accessing a lazy association on a detached entity throws `LazyInitializationException`.

**Spring Data's `save()`**: calls `persist()` for new entities and `merge()` otherwise (decided by whether the id is null or `isNew()`).

### Answer
- `persist` makes a transient entity managed; `merge` copies a detached entity's state onto a managed copy and returns it (the argument stays detached).
- Spring Data `save()` calls `persist` for new entities and `merge` otherwise ("new" decided by a null ID or `@Version`), so `save` on an entity with an assigned ID triggers a SELECT first; implement `Persistable` to avoid it.
- `LazyInitializationException`: touching a lazy association on a detached entity (outside the transaction).

### How to say it in the interview
"JPA is the specification and Hibernate the implementation; Spring Data JPA generates repositories on top. Entities are transient when just created, managed when attached to a persistence context, where changes are flushed automatically, detached after the context closes, and removed when scheduled for deletion. Understanding these states explains automatic updates through dirty checking, merge behaviour and LazyInitializationException."

### Key points
- Spec vs implementation vs Spring Data
- Four states and the transitions
- persist vs merge
- save() new-entity detection

### Mistakes
- Relying on `spring.jpa.open-in-view=true` (default) to hide lazy-loading problems; it keeps a DB connection for the whole request.

### Follow-ups
- Why should you set `spring.jpa.open-in-view=false`?

## Persistence context and the first-level cache
id: jpa-persistence-context
level: Medium
time: 7
tags: persistence context, first level cache, identity map, flush
related: jpa-dirty-checking, jpa-second-level-cache

### Quick
The persistence context (one per transaction by default) is an **identity map**: within it, loading the same ID returns the same object without a second query. That's the first-level cache. It also queues SQL until **flush** (before commit, before a query that could be affected, or on `flush()`).

### Explanation
The **persistence context** is a per-transaction workspace that Hibernate keeps in memory (usually one per transaction, bound to the `EntityManager`). It holds every entity loaded or saved in that transaction, keyed by type and id. It's also called the **first-level cache**.

**What it gives you**
- **Identity guarantee**: within one transaction, loading the same row twice returns the **same Java object**, so `find(Order, 5) == find(Order, 5)`. Changes made through one reference are visible through the other.
- **Repeat reads without SQL**: the second `find()` for the same id is served from memory.
- **Dirty checking**: at flush, Hibernate compares each managed entity with its loaded snapshot and issues `UPDATE`s only for what changed.
- **Write-behind**: inserts/updates are queued and sent at **flush** time (before commit, before a query that might be affected, or on explicit `flush()`), allowing batching.

**Cautions**
- It's **not shared** across transactions or threads, and is gone when the transaction ends; it's not an application cache.
- It **grows** with everything you load. Processing 1 million rows in one transaction keeps them all in memory and makes each flush slower. For batch jobs, `flush()` and `clear()` every N records, or use stateless sessions/JDBC batching.
- JPQL queries go to the database (after an auto-flush), but `find()` by id may not.

**Open Session in View** (`spring.jpa.open-in-view`, on by default with a warning) keeps the persistence context open during view rendering so lazy loading works in controllers; it also keeps a DB connection for the whole request. Many teams turn it off and fetch what they need in the service.

### Answer
- Huge batch jobs bloat the context (every loaded entity tracked): `flush()` + `clear()` every N items, or use stateless sessions / JDBC batch.
- Flush ordering is Hibernate's choice (inserts, updates, collection changes, deletes), not your call order: constraint violations surface at flush, not at `save`.
- JPQL queries bypass the identity-map lookup but results are merged into it.

### How to say it in the interview
"The persistence context is Hibernate's per-transaction map of managed entities, the first-level cache. It guarantees one object per row within a transaction, avoids repeated selects by id, tracks changes for dirty checking and delays writes until flush so they can be batched. It isn't shared across transactions, and it grows with every entity loaded, so batch jobs flush and clear periodically. I usually disable open-in-view and load what I need in the service."

### Key points
- Identity map semantics
- Flush timing and triggers
- flush/clear in batches

### Mistakes
- Expecting `save()` to have executed SQL immediately.

### Follow-ups
- How do you enable JDBC batching in Hibernate? (`hibernate.jdbc.batch_size`, `order_inserts`; `IDENTITY` ID generation disables insert batching, use sequences.)

## Second-level cache
id: jpa-second-level-cache
level: Medium
time: 5
tags: second level cache, hibernate cache, caching, ehcache
related: jpa-persistence-context, caching-strategies

### Quick
An optional, `SessionFactory`-wide cache (Ehcache, Infinispan, Hazelcast via JCache) shared across transactions for entities, collections and queries. Good for read-mostly reference data; risky for frequently updated data or when other systems write to the same tables (stale reads).

### Explanation
The **second-level (L2) cache** is shared across transactions and sessions within one application instance (or a cluster with a distributed provider). When an entity is loaded by id, Hibernate checks the persistence context (L1), then the L2 cache, then the database.

**Setup**: enable it (`hibernate.cache.use_second_level_cache=true`), choose a provider through JCache (Ehcache, Caffeine via JCache, Infinispan, Hazelcast), and mark cacheable entities with `@Cacheable` and `@Cache(usage = CacheConcurrencyStrategy.READ_WRITE)`. Collections and query results have separate caches (the **query cache** is rarely worth it: it's invalidated whenever any related table changes).

**Concurrency strategies**: `READ_ONLY` (immutable reference data, fastest), `NONSTRICT_READ_WRITE` (rare updates, brief staleness OK), `READ_WRITE` (soft locks to avoid stale reads), `TRANSACTIONAL` (JTA providers).

**Good fits**: reference data that's read constantly and rarely changes: countries, currencies, product categories, configuration rows.

**Bad fits / pitfalls**
- Frequently updated data (cache churn, contention).
- **Multiple instances** with a local cache: instance A updates a row, instance B's local cache stays stale. You need a distributed cache or short TTLs.
- **Bulk updates and native SQL** bypass the cache, leaving it stale unless evicted.
- Debugging complexity: "why didn't my change show up?"

Many teams prefer an **explicit application cache** (Spring `@Cacheable` with Redis or Caffeine) on service methods, where invalidation is visible in code.

### Answer
- Concurrency strategies: `READ_ONLY`, `NONSTRICT_READ_WRITE`, `READ_WRITE`, `TRANSACTIONAL`.
- Query cache is invalidated on any write to involved tables; often more trouble than it's worth.
- In multi-instance services, a local L2 cache diverges between nodes unless clustered; many teams prefer explicit application caching (Spring Cache + Redis/Caffeine) with clear invalidation.

### How to say it in the interview
"The second-level cache is shared across sessions and caches entities by id after the persistence context misses. I'd use it only for read-mostly reference data with an appropriate concurrency strategy, because frequently updated data churns it, local caches go stale across instances, and bulk or native updates bypass it. For most business data I prefer explicit Spring caching with Redis or Caffeine."

### Key points
- Scope: across transactions
- Fits read-mostly data
- Staleness and multi-node issues

### Mistakes
- Enabling L2 cache for everything as a performance fix.

### Follow-ups
- How would you cache product catalogue data across 20 service instances? ([[caching-strategies]])

## Lazy vs eager loading, the N+1 problem and fetch joins
id: jpa-n-plus-one
level: Hard
time: 10
tags: lazy loading, eager, n+1, fetch join, entitygraph, batch size
compile: no
related: jpa-entity-relationships, sql-query-optimization

### Quick
**N+1**: one query loads N parents, then accessing each parent's lazy association fires one more query per parent. Fix by fetching what the use case needs in one go: `JOIN FETCH` in JPQL, `@EntityGraph`, or `@BatchSize`/`default_batch_fetch_size` (loads associations in `IN (…)` batches); or a DTO projection query. Keep associations LAZY by default; `@ManyToOne` and `@OneToOne` are EAGER by default and should usually be made LAZY.

### Explanation
**Lazy vs eager**
- **Lazy** association: not loaded until you access it (Hibernate gives you a proxy or an uninitialised collection). Default for `@OneToMany` and `@ManyToMany`.
- **Eager**: loaded together with the owner. Default for `@ManyToOne` and `@OneToOne` (and usually a bad default).

**The N+1 problem**: you run 1 query to load N orders, then loop and access `order.getCustomer()` or `order.getItems()`; each access triggers another query. 100 orders → 101 queries. With eager fetching it can happen invisibly, because Hibernate may fetch eager associations with separate selects too.

**How to spot it**: SQL logs (`spring.jpa.show-sql`, or better a proxy like datasource-proxy/p6spy), Hibernate statistics, APM traces showing dozens of identical queries per request, or tests that assert query counts.

**Fixes**
- **Fetch join** in JPQL: `select o from Order o join fetch o.customer where o.status = :s` (one query).
- **`@EntityGraph(attributePaths = {"customer", "items"})`** on a Spring Data repository method.
- **Batch fetching**: `@BatchSize(size = 50)` or `hibernate.default_batch_fetch_size=50`, which loads lazy associations for 50 owners in one `IN (...)` query (N+1 becomes 1 + N/50).
- **DTO projections**: select exactly the columns you need into records (`select new com.app.OrderSummary(o.id, c.name) …`); best for read-only lists.
- Make `@ManyToOne` **lazy** (`fetch = FetchType.LAZY`) and fetch explicitly per use case.

**Caveats**: fetch-joining two collections at once causes a Cartesian product (`MultipleBagFetchException` for lists); paginating with a collection fetch join happens in memory (warning HHH000104). Use batch fetching or two queries instead.

### Answer
```java
public interface OrderRepository extends JpaRepository<Order, Long> {
    @Query("select distinct o from Order o join fetch o.items where o.customerId = :cid")
    List<Order> findWithItems(@Param("cid") long customerId);

    @EntityGraph(attributePaths = {"items", "shipment"})
    List<Order> findByStatus(OrderStatus status);
}
```
- Fetch-joining two collections causes a Cartesian product (`MultipleBagFetchException` for Lists); fetch one, batch the other.
- Fetch join + pagination: Hibernate paginates in memory (warning HHH90003004); paginate IDs first, then fetch.
- Detect N+1: SQL logging in tests, Hibernate statistics, or assertions on query counts.

### How to say it in the interview
"N+1 happens when one query loads N entities and touching a lazy or eagerly-selected association runs another query for each. I detect it from SQL logs or query counts in tests, and fix it with fetch joins or entity graphs for the use case, batch fetching for collections, or DTO projections for read-only views. I keep associations lazy by default and avoid fetch-joining multiple collections or paginating with collection fetch joins."

### Key points
- Explain the N+1 mechanics
- Fixes: fetch join, entity graph, batch size, DTO projections
- Default fetch types and making to-one LAZY
- Pagination and multiple-collection pitfalls

### Mistakes
- Switching everything to EAGER (loads too much everywhere, and EAGER can itself trigger N+1).

### Follow-ups
- An endpoint got slow as data grew; logs show hundreds of similar SELECTs per request. Walk through the fix.

## Entity relationships and mapping best practices
id: jpa-entity-relationships
level: Medium
time: 8
tags: onetomany, manytoone, manytomany, mappedby, cascade, orphanremoval
related: jpa-n-plus-one

### Quick
Prefer `@ManyToOne` on the child (owning side, holds the FK) with a `mappedBy` `@OneToMany` on the parent only if you need it. Keep helper methods that set both sides. Use `cascade` and `orphanRemoval` only within an aggregate (order → order lines), never across aggregates. Replace `@ManyToMany` with an explicit join entity when the link has attributes.

### Explanation
Relationship annotations map foreign keys to object references:
- **`@ManyToOne`** (many orders → one customer): the foreign key lives on the "many" side (`orders.customer_id`). This is the most common and the simplest mapping. Make it `LAZY`.
- **`@OneToMany`** (one customer → many orders): usually the inverse side, `mappedBy = "customer"`, pointing to the `@ManyToOne` field. The many side **owns** the relationship (its foreign key is what gets written).
- **`@OneToOne`**: shared primary key (`@MapsId`) or a unique foreign key.
- **`@ManyToMany`**: join table. For anything beyond a pure link, model the join as its own entity (e.g. `Enrollment` with a `grade`), because you'll eventually need extra columns.

**Best practices**
- **Bidirectional associations need both sides kept in sync**: add helper methods (`order.addItem(item)` sets both `items.add(item)` and `item.setOrder(this)`).
- **Cascade** only from aggregate roots to parts they own (`Order` → `OrderLine` with `cascade = ALL, orphanRemoval = true`); never cascade from a child to a parent or across aggregates.
- Prefer **`Set`** for `@ManyToMany`; be careful with `List` bags and multiple fetches.
- **Don't expose entities** in APIs; avoid `toString`/JSON serialisation of bidirectional graphs (infinite recursion).
- **Equality**: base `equals/hashCode` on a business key or a stable id strategy, not all fields.
- Use **`@Version`** for optimistic locking on entities that are edited concurrently.
- Avoid huge collections on an entity (a customer with 1M orders); query them with pagination instead of mapping them.

### Answer
- The owning side (without `mappedBy`) decides what gets written; changing only the inverse side does nothing.
- Unidirectional `@OneToMany` without `@JoinColumn` creates a join table and extra statements.
- `Set` vs `List` for collections: `Set` needs stable `equals/hashCode`; bags (Lists) can't be fetch-joined twice.
- `CascadeType.REMOVE` on `@ManyToMany` deletes shared entities: almost always wrong.

### How to say it in the interview
"I default to a lazy @ManyToOne on the side holding the foreign key and use @OneToMany with mappedBy only when the parent truly manages its children, syncing both sides with helper methods and cascading only within an aggregate, with orphanRemoval for owned children. Many-to-many with attributes becomes its own entity. I avoid mapping huge collections, keep entities out of APIs, and add @Version for concurrently edited entities."

### Key points
- Owning side and mappedBy
- Bidirectional helpers
- Cascade within aggregates only
- Join entity over ManyToMany

### Mistakes
- `toString`/`equals` that traverse relations (infinite recursion, accidental lazy loads).

### Follow-ups
- How would you map an order with lines and a customer reference in a DDD-friendly way?

## Optimistic vs pessimistic locking
id: jpa-optimistic-pessimistic-locking
level: Hard
time: 10
tags: optimistic locking, pessimistic locking, version, select for update, lost update
compile: no
related: sql-isolation-levels, sql-locks-deadlocks, distributed-locks

### Quick
**Optimistic** (`@Version` column): no locks while reading; the UPDATE includes `WHERE version = ?` and fails with `OptimisticLockException` if someone else committed first, so you retry or report a conflict. Best when conflicts are rare. **Pessimistic** (`@Lock(PESSIMISTIC_WRITE)` → `SELECT … FOR UPDATE`): lock rows while you work. Best for hot rows with frequent conflicts (inventory, balances), at the cost of blocking and deadlock risk.

### Explanation
Both prevent **lost updates**: two users read the same row, both change it, and the second save silently overwrites the first.

**Optimistic locking** assumes conflicts are rare.
- Add a `@Version` column (integer or timestamp). Every update runs `UPDATE … SET …, version = version + 1 WHERE id = ? AND version = ?`.
- If another transaction updated the row first, zero rows match and Hibernate throws `OptimisticLockException` (Spring: `ObjectOptimisticLockingFailureException`).
- The application then **retries** (re-read and re-apply) or returns **409 Conflict** to the user ("someone else edited this").
- No database locks are held while the user thinks, so it scales well. Great for web edits, carts, profiles; also works across HTTP requests if the client sends the version back (ETag/If-Match).

**Pessimistic locking** assumes conflicts are likely.
- `@Lock(LockModeType.PESSIMISTIC_WRITE)` on a repository query → `SELECT … FOR UPDATE`: the row is locked until the transaction ends; other writers (and `FOR UPDATE` readers) wait.
- Guarantees exclusive access, at the cost of blocking, possible deadlocks and lower throughput. Always set a **lock timeout** (`jakarta.persistence.lock.timeout`) and keep transactions short.
- Good for **hot rows with frequent conflicts** where retries would mostly fail: decrementing stock for a flash sale, wallet balances, allocating sequential numbers. `SKIP LOCKED` variants are useful for job queues.

**Alternative for counters**: an atomic conditional update in SQL (`UPDATE stock SET qty = qty - 1 WHERE id = ? AND qty > 0`) avoids both read-then-write and explicit locks.

### Answer
```java
@Entity class Wallet { @Id Long id; long balanceCents; @Version long version; }

interface WalletRepository extends JpaRepository<Wallet, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @QueryHints(@QueryHint(name = "jakarta.persistence.lock.timeout", value = "2000"))
    @Query("select w from Wallet w where w.id = :id")
    Optional<Wallet> lockById(@Param("id") long id);
}
```
- Optimistic locking protects against **lost updates** across HTTP requests too: send the version to the client (ETag / If-Match).
- Alternatives that avoid read-modify-write entirely: atomic SQL (`UPDATE wallet SET balance = balance - :amt WHERE id = :id AND balance >= :amt`).
- Always set lock timeouts; lock rows in a consistent order to avoid deadlocks.

### How to say it in the interview
"Optimistic locking uses a @Version column checked in the UPDATE's WHERE clause; a conflict throws OptimisticLockException and I retry or return 409. It holds no locks, so it's my default for typical edits. Pessimistic locking uses SELECT FOR UPDATE to lock rows until commit, which suits hot rows with frequent conflicts like balances or stock, but needs short transactions and lock timeouts. For simple counters an atomic conditional UPDATE is often better than either."

### Key points
- Version check vs row locks
- When each fits (conflict rate)
- Retry on optimistic failure
- Atomic conditional updates as a third option
- Lock timeouts and ordering

### Mistakes
- Retrying an optimistic failure without re-reading the entity.

### Follow-ups
- Two instances of a service sell the last item at the same time: show three different fixes.

## Dirty checking
id: jpa-dirty-checking
level: Medium
time: 5
tags: dirty checking, flush, snapshot, readonly
related: jpa-persistence-context, spring-transaction-management

### Quick
Hibernate keeps a snapshot of each managed entity's loaded state; at flush it compares current values with the snapshot and issues UPDATEs for changed entities automatically: no `save()` needed inside a transaction. The cost is CPU and memory proportional to managed entities.

### Explanation
**Dirty checking** is how Hibernate saves changes to managed entities without you calling `save()`:
1. When an entity is loaded into the persistence context, Hibernate keeps a **snapshot** of its field values.
2. At **flush** (before commit, before certain queries, or on `flush()`), it compares each managed entity's current values with its snapshot.
3. For every entity that changed, it issues an `UPDATE` (all columns by default, or only changed ones with `@DynamicUpdate`).

**Example**: inside a `@Transactional` service method, `Order o = repo.findById(id).orElseThrow(); o.markPaid();` commits an `UPDATE orders SET status='PAID' …` automatically. Calling `repo.save(o)` here is harmless but redundant.

**Things to know**
- Only **managed** entities are checked; changes to detached entities are ignored unless merged.
- The comparison costs CPU proportional to the number of managed entities: loading 50,000 entities and flushing compares all of them. For read-only operations use `@Transactional(readOnly = true)` (Hibernate then skips snapshots/dirty checks) or DTO projections.
- **Accidental updates**: modifying an entity for display purposes (e.g. formatting a field) inside a transaction will be persisted. Don't mutate entities you don't intend to save.
- **Bytecode enhancement** can track changes as they happen instead of comparing snapshots.

### Answer
- `@Transactional(readOnly = true)` sets the session to read-only: no snapshots, no dirty checking.
- `@DynamicUpdate` writes only changed columns (useful for wide tables and reducing conflicts).
- Accidental updates happen when you mutate an entity "just for display" inside a transaction.

### How to say it in the interview
"Hibernate snapshots managed entities when they're loaded and, at flush, compares current state with the snapshot, issuing UPDATEs for whatever changed, so inside a transaction modifying a managed entity is enough to persist it. It only applies to managed entities, costs more as the persistence context grows, and can cause accidental writes, so I use readOnly transactions or projections for reads."

### Key points
- Snapshot comparison at flush
- No explicit save needed for managed entities
- readOnly optimisation

### Mistakes
- Modifying entities in a mapping step and unknowingly persisting the change.

### Follow-ups
- How would you bulk-update a million rows efficiently? (JPQL/SQL bulk update or JDBC batch, not entity-by-entity.)

## How does @Transactional work internally?
id: spring-transactional-internals
level: Hard
time: 10
tags: transactional, proxy, transactioninterceptor, self-invocation, connection
related: spring-proxies-aop, spring-transaction-propagation, spring-rollback-rules

### Quick
Spring wraps the bean in a proxy whose `TransactionInterceptor` asks the `PlatformTransactionManager` to begin (or join) a transaction, binds the connection/`EntityManager` to the current thread (`TransactionSynchronizationManager`), invokes your method, then commits or rolls back based on the outcome and rollback rules. Consequences: only external calls through the proxy are transactional, and the transaction is bound to **one thread**.

### Explanation
Step by step, here's what happens when a controller calls `orderService.placeOrder()` and `placeOrder` is `@Transactional`:

![@Transactional works because callers talk to a proxy](illus:tx-proxy)

1. At startup, an infrastructure `BeanPostProcessor` sees `@Transactional` and wraps `OrderService` in a **proxy** (CGLIB subclass in Boot). The controller receives the proxy.
2. The call hits the proxy's **`TransactionInterceptor`**, which reads the method's transaction attributes (propagation, isolation, timeout, readOnly, rollback rules).
3. It asks the **`PlatformTransactionManager`** (`JpaTransactionManager` for JPA) to get or create a transaction. For a new one, the manager obtains a JDBC connection from the pool (HikariCP), sets `autoCommit=false`, applies isolation/read-only, and opens/binds an `EntityManager`.
4. These resources are bound to the current thread via **`TransactionSynchronizationManager`** (thread-local storage), which is how repositories called inside the method use the **same connection and persistence context**.
5. Your method runs.
6. On normal return → flush and **commit**. If an exception escapes → **rollback** for `RuntimeException`/`Error` (or as configured by `rollbackFor`); checked exceptions commit by default.
7. Resources are unbound and the connection returns to the pool; after-commit callbacks (`@TransactionalEventListener(phase = AFTER_COMMIT)`) run.

**Consequences**
- **Thread-bound**: work done on another thread (`@Async`, `CompletableFuture.supplyAsync`) runs **outside** the transaction.
- **Proxy-bound**: self-invocation and private/final methods bypass it.
- **A transaction holds a DB connection** for its whole duration; slow non-DB work inside it exhausts the pool under load.
- If inner code marks the transaction rollback-only and outer code catches the exception and tries to commit, you get `UnexpectedRollbackException`.

### Answer
- Self-invocation (`this.save()`) skips the proxy → no new transaction / wrong propagation.
- Works on public methods (Spring 6 also supports protected/package-private for CGLIB proxies, but stay public).
- Work handed to another thread (`@Async`, `CompletableFuture`, parallel streams) does not join the transaction.
- Checked exceptions don't roll back by default ([[spring-rollback-rules]]).
- Transactional tests roll back automatically.

### How to say it in the interview
"@Transactional works through a proxy whose TransactionInterceptor asks the PlatformTransactionManager to begin or join a transaction; the manager takes a connection, disables auto-commit and binds the connection and EntityManager to the thread through TransactionSynchronizationManager, so repositories share them. After the method it commits, or rolls back on runtime exceptions by default. Because it's proxy- and thread-bound, self-invocation, async code and long non-DB work inside transactions are the classic pitfalls."

### Key points
- Proxy + TransactionInterceptor + transaction manager
- Thread-bound resources
- Self-invocation and threading pitfalls
- Commit/rollback decision

### Mistakes
- Calling a `REQUIRES_NEW` method from the same class and expecting a separate transaction.

### Follow-ups
- How would you see whether a transaction is active at a given line? (`TransactionSynchronizationManager.isActualTransactionActive()`, or DEBUG logs for `org.springframework.transaction`.)

## Transaction propagation
id: spring-transaction-propagation
level: Hard
time: 10
tags: propagation, required, requires_new, nested, mandatory, transaction
related: spring-transactional-internals, spring-rollback-rules

### Quick
Propagation decides what happens when a transactional method is called while a transaction may already exist. **REQUIRED** (default): join or create. **REQUIRES_NEW**: suspend the outer and start an independent one (needs a second connection). **NESTED**: savepoint inside the outer (JDBC only). **MANDATORY**: must exist. **SUPPORTS**, **NOT_SUPPORTED**, **NEVER** for the remaining cases.

### Explanation
**Propagation** answers: "when a transactional method is called and a transaction **may already exist**, what should happen?"

| Propagation | Existing transaction | No transaction | Typical use |
|---|---|---|---|
| `REQUIRED` (default) | Join it | Start a new one | Most service methods |
| `REQUIRES_NEW` | **Suspend** it and start an independent one | Start new | Audit logs or outbox entries that must persist even if the caller rolls back; per-item processing in a batch |
| `NESTED` | Savepoint inside the existing one (partial rollback) | Start new | Try a step, roll back just that step (JDBC savepoints; not with JPA's JpaTransactionManager by default) |
| `SUPPORTS` | Join | Run without | Read operations that don't care |
| `NOT_SUPPORTED` | Suspend, run without | Run without | Long non-transactional work |
| `MANDATORY` | Join | **Throw** | Enforce that callers provide a transaction |
| `NEVER` | **Throw** | Run without | Enforce no transaction |

**Important behaviours**
- With `REQUIRED`, if an inner method throws a runtime exception, the **whole** shared transaction is marked rollback-only, even if the outer method catches it. Committing then fails with `UnexpectedRollbackException`.
- `REQUIRES_NEW` uses a **second database connection** while the outer one is suspended. Under load, nested `REQUIRES_NEW` calls can exhaust the connection pool (each request needs two connections), a classic deadlock-like stall.
- Propagation only applies when the call goes **through the proxy** (not self-invocation).

### Answer
| Propagation | Existing tx | No tx |
|---|---|---|
| REQUIRED | join | create |
| REQUIRES_NEW | suspend + new | create |
| NESTED | savepoint | create |
| MANDATORY | join | exception |
| SUPPORTS | join | run without |
| NOT_SUPPORTED | suspend, run without | run without |
| NEVER | exception | run without |

- Classic use of REQUIRES_NEW: write an audit/failure log that must persist even if the business transaction rolls back.
- REQUIRES_NEW holds two connections at once: under load with a small pool this can **deadlock the pool** (every thread holds one connection and waits for a second).
- With REQUIRED, an inner method throwing a runtime exception marks the shared transaction rollback-only; catching it in the outer method then leads to `UnexpectedRollbackException` at commit.

### How to say it in the interview
"Propagation decides what happens when a transactional method is called within an existing transaction. REQUIRED joins or creates and is the default; REQUIRES_NEW suspends the outer transaction and runs independently, which I use for audit records that must survive a rollback; NESTED uses savepoints; MANDATORY and NEVER enforce expectations. I remember that an inner failure under REQUIRED marks the whole transaction rollback-only, and that REQUIRES_NEW needs a second connection, which can exhaust the pool."

### Key points
- Seven modes with the table
- REQUIRES_NEW use case and connection cost
- Rollback-only marking with REQUIRED

### Mistakes
- Catching an inner exception and expecting the outer transaction to commit normally.

### Follow-ups
- Explain `UnexpectedRollbackException: Transaction silently rolled back because it has been marked as rollback-only`.

## Transaction isolation in Spring
id: spring-transaction-isolation
level: Medium
time: 6
tags: isolation, read committed, repeatable read, serializable, transactional
related: sql-isolation-levels, jpa-optimistic-pessimistic-locking

### Quick
`@Transactional(isolation = …)` sets the JDBC isolation level for a new transaction: `READ_UNCOMMITTED`, `READ_COMMITTED`, `REPEATABLE_READ`, `SERIALIZABLE`, or `DEFAULT` (the database's: READ COMMITTED for PostgreSQL/Oracle, REPEATABLE READ for MySQL InnoDB). Higher isolation prevents more anomalies but adds locking or serialization failures that you must retry.

### Explanation
**Isolation** controls what a transaction can see of other transactions' uncommitted or newly committed changes. `@Transactional(isolation = …)` sets it for that transaction; `DEFAULT` uses the database's default.

| Level | Prevents | Still allows | Notes |
|---|---|---|---|
| READ_UNCOMMITTED | — | Dirty reads | Rarely used; PostgreSQL treats it as READ COMMITTED |
| READ_COMMITTED | Dirty reads | Non-repeatable reads, phantoms | Default in PostgreSQL, Oracle, SQL Server |
| REPEATABLE_READ | + non-repeatable reads | Phantoms (in standard SQL; MySQL InnoDB and PostgreSQL's snapshot prevent most) | Default in MySQL InnoDB |
| SERIALIZABLE | All anomalies | — | Lowest concurrency; PostgreSQL may abort with serialization failures that you must retry |

**Anomalies explained**
- **Dirty read**: reading another transaction's uncommitted change (which might roll back).
- **Non-repeatable read**: reading the same row twice in one transaction and getting different values because someone committed in between.
- **Phantom read**: running the same range query twice and getting new rows.
- **Lost update / write skew**: two transactions read, decide, and write based on stale data (two doctors both going off call). Isolation levels handle these differently per database.

**Practice**: most applications run at READ COMMITTED and protect specific invariants with **optimistic locking (`@Version`)**, **`SELECT … FOR UPDATE`**, unique constraints or conditional updates, rather than raising isolation globally. Use SERIALIZABLE for small, critical transactions and **retry** on serialization failures.

### Answer
- Isolation applies only when the method **starts** the transaction; joined calls inherit the outer level.
- With connection pools, the level is reset on return to the pool; Hikari handles it but it costs a round trip.
- Most systems keep the default and protect specific invariants with optimistic locking, `SELECT … FOR UPDATE` or constraints. Details: [[sql-isolation-levels]].

### How to say it in the interview
"Isolation determines which concurrent changes a transaction sees. READ COMMITTED prevents dirty reads and is the usual default; REPEATABLE READ also prevents non-repeatable reads; SERIALIZABLE prevents all anomalies including write skew but reduces concurrency and requires retries. In Spring I set it per method when needed, but usually I stay at the default and protect invariants with optimistic locking, row locks or constraints."

### Key points
- Database defaults differ
- Only applies when starting the transaction
- Targeted locking over global high isolation

### Mistakes
- Setting `SERIALIZABLE` everywhere and not handling serialization failures.

### Follow-ups
- Which anomaly causes a double-booked seat under READ COMMITTED, and how do you stop it?

## Rollback rules
id: spring-rollback-rules
level: Medium
time: 5
tags: rollback, checked exception, rollbackfor, transactional
related: spring-transactional-internals, java-exceptions

### Quick
By default Spring rolls back on unchecked exceptions (`RuntimeException`, `Error`) and **commits** on checked exceptions. Override with `rollbackFor = Exception.class` or `noRollbackFor`. A caught exception never triggers rollback unless you rethrow or call `setRollbackOnly()`.

### Explanation
By default, Spring rolls back a transaction when an **unchecked exception** (`RuntimeException` or `Error`) escapes the `@Transactional` method, and **commits** when a **checked exception** escapes. This mirrors the EJB convention that checked exceptions are "business outcomes" the caller handles.

**Controlling it**
- `@Transactional(rollbackFor = Exception.class)` rolls back on checked exceptions too (some teams set this on every service, or use unchecked domain exceptions everywhere).
- `noRollbackFor = SomeException.class` commits despite that exception (e.g. you want to save an "attempt failed" record and still throw).
- Programmatic: `TransactionAspectSupport.currentTransactionStatus().setRollbackOnly()`.

**Common bugs**
- **Catching the exception inside the transactional method** and not rethrowing: the proxy never sees it, so it **commits** partial work.
- Throwing a checked exception (e.g. a custom `InsufficientFundsException extends Exception`) and expecting a rollback.
- Inner `REQUIRED` method throws, outer catches → the transaction is already marked rollback-only → `UnexpectedRollbackException` at commit.
- Exceptions in `@Async` or other threads don't affect the caller's transaction.

### Answer
- The default mirrors EJB conventions; many teams set `rollbackFor = Exception.class` on a custom meta-annotation.
- Programmatic: `TransactionAspectSupport.currentTransactionStatus().setRollbackOnly()`.
- Kotlin has no checked exceptions, so every exception is effectively "unchecked" from the caller's view but Spring still inspects the type.

### How to say it in the interview
"Spring rolls back on unchecked exceptions and errors and commits on checked ones by default. I either use unchecked domain exceptions or set rollbackFor where checked exceptions are used, use noRollbackFor deliberately when something must be saved despite an error, and avoid swallowing exceptions inside transactional methods, since that commits partial work. An inner REQUIRED failure caught by the outer method leads to UnexpectedRollbackException."

### Key points
- Unchecked roll back, checked commit
- rollbackFor / noRollbackFor
- Swallowed exceptions commit

### Mistakes
- Throwing a checked business exception and being surprised the partial changes committed.

### Follow-ups
- Design a custom `@BusinessTransactional` annotation with your team's rules.

## Connection pooling and HikariCP
id: hikaricp-connection-pooling
level: Medium
time: 8
tags: hikaricp, connection pool, maximumpoolsize, connection timeout, leak detection
related: prod-connection-pool-exhaustion, spring-transaction-propagation

### Quick
Opening a DB connection costs TCP + TLS + auth (milliseconds), so pools keep connections open and lend them out. HikariCP is Boot's default. Key settings: `maximum-pool-size` (small: roughly cores × 2 + disks is the classic starting point, and total connections across all pods must fit the DB's limit), `connection-timeout` (how long a thread waits for a connection), `max-lifetime` (shorter than DB/proxy idle cuts), `leak-detection-threshold`.

### Explanation
Opening a database connection is expensive (TCP handshake, TLS, authentication, session setup: often tens of milliseconds). A **connection pool** keeps a set of open connections and lends them out per transaction. **HikariCP** is Spring Boot's default pool: small, fast and well instrumented.

**Key settings**
- `maximumPoolSize` (default 10): max connections. **Bigger is not better**: the database has limited CPU and disk; too many concurrent queries cause contention. A common starting formula for the database side is around `(cores × 2) + effective spindles`, then tune with load tests. Remember the **fleet total**: 30 pods × 20 connections = 600 connections against one database.
- `minimumIdle`: Hikari recommends equal to max (a fixed-size pool).
- `connectionTimeout` (default 30 s): how long a thread waits for a free connection before failing. Lower it (e.g. 2–5 s) so overload fails fast instead of piling up threads.
- `maxLifetime` (default 30 min): retire connections before the database or a network device kills them; set it a bit shorter than DB/firewall timeouts.
- `idleTimeout`, `keepaliveTime`, `leakDetectionThreshold` (logs a stack trace when a connection is held too long, finding leaks).

**Pool exhaustion symptoms**: requests time out with "Connection is not available, request timed out after 30000ms", thread dumps show threads waiting in `HikariPool.getConnection`, and the pool's `active = max` while `pending` grows. Causes: slow queries, long transactions (remote calls inside `@Transactional`), connection leaks, `REQUIRES_NEW` nesting, or a pool smaller than the thread pool needs.

**Metrics**: Hikari publishes `hikaricp.connections.active/idle/pending/usage/acquire` via Micrometer; alert on pending > 0 for long and on acquire time.

### Answer
- Bigger pools aren't faster: the database has a fixed number of cores; excess connections cause contention.
- **Total** = pods × pool size × services sharing the DB: autoscaling can exhaust `max_connections`. PgBouncer or RDS Proxy multiplex connections.
- Symptoms of exhaustion: `SQLTransientConnectionException: Connection is not available, request timed out after 30000ms`, threads parked in `HikariPool.getConnection`. Usual causes: slow queries, long transactions, remote calls inside transactions, leaks.
- Metrics: `hikaricp.connections.active`, `.pending`, `.acquire`, `.usage`.

### How to say it in the interview
"A pool reuses expensive database connections; HikariCP is Boot's default. I keep it fixed-size and fairly small, sized by load testing and the total across all instances rather than one per request thread, lower connectionTimeout so overload fails fast, set maxLifetime below network or DB idle limits, and enable leak detection. When the pool is exhausted I look at slow queries, long transactions with remote calls inside, leaks and REQUIRES_NEW nesting, using the Hikari metrics and thread dumps."

### Key points
- Why pools exist
- Small pool sizing and the fleet-wide total
- Timeouts and max lifetime
- Exhaustion symptoms and causes
- Pool metrics

### Mistakes
- Raising the pool size to 200 per pod to "fix" timeouts.

### Follow-ups
- Walk through a connection pool exhaustion incident: [[prod-connection-pool-exhaustion]].
