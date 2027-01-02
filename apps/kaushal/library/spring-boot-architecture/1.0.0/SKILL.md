---
name: spring-boot-architecture
description: "Structures a Spring Boot application - packages, controller, service and repository duties, constructor injection, typed configuration, transactions and startup checks. Use when creating a Spring Boot service, deciding where code belongs, or reviewing its structure."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Spring Boot Application Architecture

## Purpose

Give every class an obvious home, so that a feature can be found, changed and tested in one area.

## Scope

Covers the inside of one Spring Boot application with a layered design. For ports and adapters, use hexagonal-architecture. For several modules in one deployable, use modular-monolith.

## When to use

- Starting a Spring Boot service.
- Controllers hold business rules, or services have become a tangle.

## When not to use

- Small jobs with one entry point and no persistence. A single package is enough.

## Prerequisites

- Java 17 or later with a supported Spring Boot line (3.5 or 4.x).

## Core principles

- Dependencies point one way: web, then service, then repository.
- Package by feature first, by layer inside the feature.
- Prefer plain Java. Use a Spring feature when it removes more than it adds.

## Mandatory engineering rules

1. A controller parses input, calls one service method and shapes the response. No business rules, no repositories, no `@Transactional`.
2. A service method is one use case and owns the transaction. Services never see `HttpServletRequest` or `ResponseEntity`.
3. A repository loads and stores. It never decides.
4. Never return a JPA entity from a controller. Map to a response record inside the transaction.
5. Inject through the constructor into `final` fields. No field injection.
6. Bind settings to a validated `@ConfigurationProperties` record, so that a missing value stops startup. Do not scatter `@Value`.
7. Set `spring.jpa.open-in-view=false`, so that lazy loading cannot run queries while the response is rendered.
8. Keep remote calls out of database transactions. They hold a connection for as long as the other side takes.
9. Call `@Transactional`, `@Async` and `@Cacheable` methods from another bean. A call through `this` skips the proxy.
10. Make beans stateless. They are singletons shared by every request.
11. Keep environment differences in configuration, never in `if (profile…)`.
12. Let Flyway or Liquibase own the schema, and set `ddl-auto=validate`.

## Recommended implementation patterns

- Package-private by default. Only the service interface or facade of a feature is public.
- An application event with `@TransactionalEventListener(AFTER_COMMIT)` for side effects inside the same process. Use an outbox when the event must not be lost.
- One `RestClient` bean per remote system, with its own timeouts.
- A `Clock` bean, so that time can be tested.

## Project structure

```
com.example.shop
├── ShopApplication.java
├── order/
│   ├── OrderController.java
│   ├── OrderService.java
│   ├── OrderRepository.java
│   ├── Order.java
│   └── dto/…
├── catalogue/…
└── common/            # error handling, security, configuration. Keep it small.
```

## Naming conventions

- `OrderController`, `OrderService`, `OrderRepository`, `PlaceOrderRequest`, `OrderResponse`.
- Configuration prefixes use kebab-case: `shop.payment.connect-timeout`.

## Security requirements

- Deny by default in the security filter chain, then open specific paths.
- Expose only `health` from Actuator publicly. Put the rest on an internal port.
- Read secrets from the environment or a secret manager. Never commit them.

## Performance considerations

- Match the connection pool to what the database can serve, not to the number of request threads.
- Turn on virtual threads (`spring.threads.virtual.enabled=true`, Java 21) for blocking workloads, and then limit scarce resources explicitly.

## Testing requirements

- Unit test services without Spring.
- Use `@WebMvcTest` for the web contract and `@DataJpaTest` with a real database for queries.
- One `@SpringBootTest` proves that the application starts with production-like settings.
- Enforce the dependency direction with ArchUnit.

## Anti-patterns

- A service that only forwards to a repository for every method. Call the repository for simple reads, if your team allows it.
- Circular dependencies hidden with `@Lazy`. Extract the shared part.
- A `common` package that everything depends on and that keeps growing.
- Business logic in entity listeners or AOP, where nobody finds it.

## Code examples

- [`examples/PaymentProperties.java`](examples/PaymentProperties.java): Typed settings that stop the application at startup when something is missing.
- [`examples/OrderService.java`](examples/OrderService.java): A use case: transaction around the database work, remote call outside it.

## Implementation checklist

- [ ] Controllers contain no rules and return no entities.
- [ ] `open-in-view` is off and the schema comes from migrations.
- [ ] Every remote client has a connect and a read timeout.
- [ ] Settings are typed and validated at startup.
- [ ] An ArchUnit test protects the layer direction.

## Definition of Done

- A new developer can guess the file for a given behaviour.
- Business rules run in tests without a Spring context.

## References

- [Spring Boot reference](https://docs.spring.io/spring-boot/reference/)
- [Externalized configuration](https://docs.spring.io/spring-boot/reference/features/external-config.html)
- [ArchUnit](https://www.archunit.org/)
