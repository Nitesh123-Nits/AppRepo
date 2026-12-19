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

### Answer
- `persist` makes a transient entity managed; `merge` copies a detached entity's state onto a managed copy and returns it (the argument stays detached).
- Spring Data `save()` calls `persist` for new entities and `merge` otherwise ("new" decided by a null ID or `@Version`), so `save` on an entity with an assigned ID triggers a SELECT first; implement `Persistable` to avoid it.
- `LazyInitializationException`: touching a lazy association on a detached entity (outside the transaction).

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

### Answer
- Huge batch jobs bloat the context (every loaded entity tracked): `flush()` + `clear()` every N items, or use stateless sessions / JDBC batch.
- Flush ordering is Hibernate's choice (inserts, updates, collection changes, deletes), not your call order: constraint violations surface at flush, not at `save`.
- JPQL queries bypass the identity-map lookup but results are merged into it.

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

### Answer
- Concurrency strategies: `READ_ONLY`, `NONSTRICT_READ_WRITE`, `READ_WRITE`, `TRANSACTIONAL`.
- Query cache is invalidated on any write to involved tables; often more trouble than it's worth.
- In multi-instance services, a local L2 cache diverges between nodes unless clustered; many teams prefer explicit application caching (Spring Cache + Redis/Caffeine) with clear invalidation.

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

### Answer
- The owning side (without `mappedBy`) decides what gets written; changing only the inverse side does nothing.
- Unidirectional `@OneToMany` without `@JoinColumn` creates a join table and extra statements.
- `Set` vs `List` for collections: `Set` needs stable `equals/hashCode`; bags (Lists) can't be fetch-joined twice.
- `CascadeType.REMOVE` on `@ManyToMany` deletes shared entities: almost always wrong.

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

### Answer
- `@Transactional(readOnly = true)` sets the session to read-only: no snapshots, no dirty checking.
- `@DynamicUpdate` writes only changed columns (useful for wide tables and reducing conflicts).
- Accidental updates happen when you mutate an entity "just for display" inside a transaction.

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

### Answer
- Self-invocation (`this.save()`) skips the proxy → no new transaction / wrong propagation.
- Works on public methods (Spring 6 also supports protected/package-private for CGLIB proxies, but stay public).
- Work handed to another thread (`@Async`, `CompletableFuture`, parallel streams) does not join the transaction.
- Checked exceptions don't roll back by default ([[spring-rollback-rules]]).
- Transactional tests roll back automatically.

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

### Answer
- Isolation applies only when the method **starts** the transaction; joined calls inherit the outer level.
- With connection pools, the level is reset on return to the pool; Hikari handles it but it costs a round trip.
- Most systems keep the default and protect specific invariants with optimistic locking, `SELECT … FOR UPDATE` or constraints. Details: [[sql-isolation-levels]].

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

### Answer
- The default mirrors EJB conventions; many teams set `rollbackFor = Exception.class` on a custom meta-annotation.
- Programmatic: `TransactionAspectSupport.currentTransactionStatus().setRollbackOnly()`.
- Kotlin has no checked exceptions, so every exception is effectively "unchecked" from the caller's view but Spring still inspects the type.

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

### Answer
- Bigger pools aren't faster: the database has a fixed number of cores; excess connections cause contention.
- **Total** = pods × pool size × services sharing the DB: autoscaling can exhaust `max_connections`. PgBouncer or RDS Proxy multiplex connections.
- Symptoms of exhaustion: `SQLTransientConnectionException: Connection is not available, request timed out after 30000ms`, threads parked in `HikariPool.getConnection`. Usual causes: slow queries, long transactions, remote calls inside transactions, leaks.
- Metrics: `hikaricp.connections.active`, `.pending`, `.acquire`, `.usage`.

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
