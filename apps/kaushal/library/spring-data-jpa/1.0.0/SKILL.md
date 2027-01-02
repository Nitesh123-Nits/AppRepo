---
name: spring-data-jpa
description: "Guides JPA and Hibernate persistence in Spring Boot - entity mapping, associations, fetching, N+1 prevention, transactions, optimistic and pessimistic locking and batching. Use when writing entities or repositories, fixing slow or excessive queries, LazyInitializationException or lost updates."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Spring Data JPA and Hibernate

## Purpose

Keep the convenience of JPA while staying in control of the SQL it runs.

## Scope

Covers mapping, fetching, writing and locking with Hibernate 6 and 7. Index and query design is in postgresql-engineering.

## When to use

- Writing entities and repositories.
- Too many queries, lost updates or `LazyInitializationException`.

## When not to use

- Reporting queries and bulk loads. Use SQL through `JdbcClient` or jOOQ.

## Prerequisites

- SQL logging that you can switch on in tests, and a real PostgreSQL or MySQL for them.

## Core principles

- Know which SQL each line runs. If you cannot say, look.
- Load what the use case needs: entities to change things, projections to show them.
- The database enforces the rules. The entity makes them convenient.

## Mandatory engineering rules

1. Map every association `LAZY`. `@ManyToOne` and `@OneToOne` are eager by default, so say it explicitly.
2. Fetch what a use case needs with `JOIN FETCH` or `@EntityGraph`. Never page over a collection fetch join, because Hibernate then pages in memory.
3. Use a projection (record or interface) for read-only lists.
4. Put `@Transactional` on the service method, with `readOnly = true` for reads.
5. Add `@Version` to every entity that people can edit at the same time, and turn the optimistic lock failure into HTTP 409.
6. Use `PESSIMISTIC_WRITE` only for short, contended updates, and set a lock timeout.
7. Know the rollback rule: unchecked exceptions roll back, checked ones commit unless you configure `rollbackFor`.
8. Base `equals` and `hashCode` on a natural key, or on the id with a constant hash code. Never on all fields, and never with Lombok's `@Data`.
9. Store enums with `@Enumerated(EnumType.STRING)`, or reordering constants corrupts data.
10. Use sequences rather than `IDENTITY` where the database has them. `IDENTITY` disables insert batching.
11. For bulk changes use one `UPDATE` query or batches of 50 or so with `flush` and `clear`.
12. Declare unique and foreign keys in the migration. An `existsBy…` check before an insert is a race.

## Recommended implementation patterns

- `default_batch_fetch_size` (for example 50) as a safety net against the lazy loads you missed.
- Two queries for a page with children: first the ids of the page, then the entities with a fetch join.
- `getReferenceById` to set a foreign key without loading the row.
- Keep the two sides of a bidirectional association in step through one helper method.

## Project structure

```
order/
├── Order.java               # entity with behaviour, no setters for everything
├── OrderLine.java
├── OrderRepository.java
└── OrderSummary.java        # projection
src/main/resources/db/migration/V1__orders.sql
```

## Naming conventions

- Tables and columns in `snake_case`, entities in the singular.
- Derived query names stop at two conditions. After that, write `@Query`.

## Security requirements

- Bind parameters. Never concatenate into JPQL or native SQL, and check sort fields against a fixed list.
- Include the owner or tenant in the query itself.

## Performance considerations

- Set `hibernate.jdbc.batch_size` and `order_inserts` for write-heavy paths.
- Count queries in tests. An endpoint that lists 20 orders should not run 21 statements.
- Use the second-level cache only for data that is read often and rarely changes.

## Testing requirements

- Run `@DataJpaTest` against the real database engine with Testcontainers, not H2.
- Flush and clear before asserting, or you test the persistence context instead of the database.
- Assert the statement count for list endpoints.
- Two parallel updates of one row: one succeeds and the other fails visibly.

## Anti-patterns

- `FetchType.EAGER` to silence a lazy loading exception.
- `CascadeType.ALL` on a `@ManyToOne`. Deleting a child can delete its parent.
- Calling `save()` on an entity that is already managed. Dirty checking does it.
- Keeping open-in-view on.

## Code examples

- [`examples/OrderRepository.java`](examples/OrderRepository.java): Projection for lists, fetch join for changes, and a short pessimistic lock.

## Implementation checklist

- [ ] Every association is lazy and every list query uses a projection or an explicit fetch.
- [ ] Editable entities have `@Version`.
- [ ] Uniqueness is enforced by a database constraint.
- [ ] A test asserts the number of statements for list endpoints.
- [ ] Tests run on the production database engine.

## Definition of Done

- You can list the SQL that the use case runs, and it does not grow with the number of rows.
- Two people editing the same record cannot silently overwrite each other.

## References

- [Hibernate user guide](https://docs.hibernate.org/orm/current/userguide/html_single/)
- [Spring Data JPA reference](https://docs.spring.io/spring-data/jpa/reference/)
