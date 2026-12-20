title: Spring Boot
blurb: Auto-configuration, configuration management, Actuator, the MVC request lifecycle, error handling, validation and testing.
group: Spring

## How does Spring Boot auto-configuration work?
id: spring-boot-autoconfiguration
level: Medium
time: 10
tags: auto-configuration, conditional, starters, spring boot
related: spring-conditional-annotations, spring-boot-starters

### Quick
`@SpringBootApplication` includes `@EnableAutoConfiguration`, which imports the classes listed in `META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports` of every jar. Each auto-configuration is guarded by `@Conditional…` annotations (class on classpath, bean missing, property set), so it only applies when relevant and **backs off** when you define your own bean.

### Explanation
Plain Spring required you to configure everything: a `DataSource`, an `EntityManagerFactory`, a transaction manager, Jackson, an embedded server. **Auto-configuration** is Spring Boot looking at your **classpath, existing beans and properties** and configuring sensible defaults for you.

**How it works**
1. `@SpringBootApplication` includes `@EnableAutoConfiguration`.
2. Boot loads the list of auto-configuration classes from `META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports` inside its jars (Boot 2.7+; earlier versions used `spring.factories`).
3. Each auto-configuration class is guarded by **conditions**, for example `DataSourceAutoConfiguration` applies only if `@ConditionalOnClass(DataSource.class)` and creates a pool only `@ConditionalOnMissingBean(DataSource.class)`, using `spring.datasource.*` properties.
4. Your own beans always win: if you define a `DataSource` bean, the auto-configured one backs off.

**Example**: adding `spring-boot-starter-data-jpa` and the PostgreSQL driver, plus `spring.datasource.url`, gives you a HikariCP pool, Hibernate, a `JpaTransactionManager` and Spring Data repositories, with no configuration classes.

**Debugging it**: run with `--debug` (or `debug=true`) to print the **condition evaluation report** (which auto-configurations matched and why), or use the Actuator `/actuator/conditions` endpoint. Exclude one with `@SpringBootApplication(exclude = …)` or `spring.autoconfigure.exclude`.

### Answer
- Example: `DataSourceAutoConfiguration` activates when a JDBC driver and `DataSource` class are present and no `DataSource` bean exists; it binds `spring.datasource.*`.
- Debug which configs applied: `--debug` or `debug=true` prints the **conditions evaluation report**; Actuator `/actuator/conditions` exposes it.
- Exclude: `@SpringBootApplication(exclude = DataSourceAutoConfiguration.class)` or `spring.autoconfigure.exclude`.
- Before Boot 2.7 the list lived in `spring.factories`.

### How to say it in the interview
"Auto-configuration classes are listed in the AutoConfiguration.imports file and applied through conditions on the classpath, existing beans and properties. For example, the DataSource auto-configuration creates a Hikari pool only if a JDBC driver is present and I haven't defined my own DataSource. My beans always take precedence, and I debug with the conditions report or exclude specific auto-configurations when needed."

### Key points
- AutoConfiguration.imports discovery
- Conditional annotations and back-off
- Conditions report for debugging
- Exclusion

### Mistakes
- Fighting auto-config with property hacks instead of defining your own bean.

### Follow-ups
- Write your own starter: an auto-configuration class + `@ConfigurationProperties` + the imports file.

## Spring Boot starters
id: spring-boot-starters
level: Easy
time: 4
tags: starters, dependencies, bom
related: spring-boot-autoconfiguration

### Quick
Starters (`spring-boot-starter-web`, `-data-jpa`, `-actuator`) are dependency bundles with compatible versions managed by the Boot BOM (`spring-boot-dependencies`), so you add one artifact and get a working, tested set of libraries plus the matching auto-configuration.

### Explanation
A **starter** is a dependency that bundles everything needed for a feature, with versions that are tested to work together. Instead of picking compatible versions of Spring MVC, Jackson, Tomcat and validation libraries yourself, you add `spring-boot-starter-web`.

Examples:
| Starter | Brings |
|---|---|
| `spring-boot-starter-web` | Spring MVC, embedded Tomcat, Jackson |
| `spring-boot-starter-webflux` | WebFlux, Reactor Netty |
| `spring-boot-starter-data-jpa` | Spring Data JPA, Hibernate, HikariCP |
| `spring-boot-starter-security` | Spring Security |
| `spring-boot-starter-actuator` | Health, metrics, Micrometer |
| `spring-boot-starter-validation` | Hibernate Validator (Bean Validation) |
| `spring-boot-starter-test` | JUnit 5, Mockito, AssertJ, Spring Test |

**Version management**: the `spring-boot-starter-parent` (or the `spring-boot-dependencies` BOM) pins versions for hundreds of libraries, so you usually omit `<version>` tags. Override a version deliberately with a property (e.g. `<jackson-bom.version>`) when you need a security fix.

**Starters + auto-configuration**: the starter puts libraries on the classpath; auto-configuration detects them and configures beans. Teams often create **custom starters** (an auto-configure module + a starter module) to share company-wide setup like logging, tracing or a standard HTTP client.

### Answer
- Version alignment comes from the parent POM or `dependencyManagement` import; override a version with a property (`<jackson-bom.version>`), carefully.
- Swap embedded servers by excluding `spring-boot-starter-tomcat` and adding `-jetty`/`-undertow`.
- Custom company starters standardise logging, tracing and security across services.

### How to say it in the interview
"Starters are curated dependency bundles for a feature, like starter-web or starter-data-jpa, with versions managed by the Boot BOM so they're compatible. They put libraries on the classpath and auto-configuration then wires them. Companies often build custom starters to share standard configuration such as tracing or security across services."

### Key points
- Curated dependency sets
- BOM-managed versions
- Company starters for platform standards

### Mistakes
- Pinning library versions that conflict with the BOM (runtime `NoSuchMethodError`).

### Follow-ups
- What belongs in an internal platform starter?

## Conditional annotations
id: spring-conditional-annotations
level: Medium
time: 5
tags: conditionalonproperty, conditionalonclass, conditionalonmissingbean
related: spring-boot-autoconfiguration

### Quick
`@ConditionalOnClass`, `@ConditionalOnMissingBean`, `@ConditionalOnBean`, `@ConditionalOnProperty`, `@ConditionalOnWebApplication`, `@ConditionalOnExpression`, `@Profile` decide whether a bean or configuration is registered. They power auto-configuration and feature toggles at startup.

### Explanation
Conditional annotations decide **whether a bean or configuration class is registered**, which is how auto-configuration adapts to your app.

| Annotation | Registers the bean when… |
|---|---|
| `@ConditionalOnClass` / `OnMissingClass` | a class is (not) on the classpath |
| `@ConditionalOnBean` / `OnMissingBean` | a bean of a type is (not) already defined |
| `@ConditionalOnProperty(name, havingValue, matchIfMissing)` | a property has a value (feature flags!) |
| `@ConditionalOnWebApplication` | the app is a servlet/reactive web app |
| `@ConditionalOnExpression` | a SpEL expression is true |
| `@ConditionalOnResource`, `@ConditionalOnJava`, `@ConditionalOnCloudPlatform` | resource present, Java version, platform |
| `@Profile("prod")` | a profile is active (a simpler, related mechanism) |
| `@Conditional(MyCondition.class)` | your custom `Condition` returns true |

**Typical uses in your own code**
- Feature toggles: `@ConditionalOnProperty(name = "payments.mock.enabled", havingValue = "true")` registers a mock gateway in test environments.
- Defaults that users can override: `@ConditionalOnMissingBean` on a default `Clock` or `ObjectMapper` bean.
- Optional integrations: configure Kafka beans only if the Kafka client is on the classpath.

**Ordering gotcha**: `@ConditionalOnBean` depends on the order in which configuration is processed; in auto-configurations use `@AutoConfiguration(after = …)` to be safe.

### Answer
```text
@Bean
@ConditionalOnProperty(prefix = "payments", name = "provider", havingValue = "stripe")
PaymentProvider stripeProvider(...) { ... }
```
- `@ConditionalOnMissingBean` in your own app code is order-sensitive; it's meant for auto-configurations (processed after user configs).
- These are startup-time decisions; runtime toggles need a feature-flag system.

### How to say it in the interview
"Conditional annotations decide whether a configuration or bean is registered based on classes on the classpath, existing beans, property values, the type of application or custom conditions. They're how auto-configuration backs off when I define my own beans, and I use them for feature flags and overridable defaults, watching the evaluation order for OnBean conditions."

### Key points
- Main conditions and their use
- Startup-time only
- OnMissingBean ordering caveat

### Mistakes
- Using `@ConditionalOnMissingBean` on regular `@Configuration` classes and getting random results.

### Follow-ups
- How would you switch an implementation per environment without code changes?

## Application properties, profiles and @ConfigurationProperties
id: spring-configuration-properties
level: Medium
time: 8
tags: application properties, profiles, configurationproperties, externalized configuration, secrets
compile: no
related: spring-conditional-annotations, aws-secrets-manager

### Quick
Boot merges configuration from many sources with a defined precedence (command-line args > env vars > profile-specific files > `application.yml` > defaults). Profiles (`spring.profiles.active=prod`) select environment-specific files and beans. Bind groups of settings to typed, validated `@ConfigurationProperties` records instead of scattering `@Value`.

### Explanation
Spring Boot reads configuration from many **property sources** with a defined precedence (higher wins): command-line arguments → environment variables (`SPRING_DATASOURCE_URL`) → `application-{profile}.yml` → `application.yml` → defaults. This lets the same jar run everywhere, configured by environment (12-factor style).

**Profiles** group environment-specific settings: `application-dev.yml`, `application-prod.yml`, activated with `spring.profiles.active=prod`. Beans can be profile-specific with `@Profile("prod")`.

**Two ways to read properties**
- `@Value("${payment.timeout:2s}")`: fine for one or two values.
- **`@ConfigurationProperties(prefix = "payment")`** on a class or **record**: binds a whole group of properties into a typed object, with relaxed binding (`timeout-ms`, `timeoutMs`, `TIMEOUT_MS` all work), type conversion (`Duration`, `DataSize`), nested objects, lists and maps, and **validation** with `@Validated` plus `@NotBlank`/`@Min`. It's the preferred approach.

**Example**
`payment.provider-url`, `payment.timeout=2s`, `payment.retry.max-attempts=3` → `record PaymentProperties(URI providerUrl, Duration timeout, Retry retry) {}` with `@ConfigurationProperties("payment")`, registered via `@ConfigurationPropertiesScan`. The app fails at startup if a required value is missing or invalid, instead of failing on the first payment.

**Secrets**: don't commit them to `application.yml`; inject through environment variables, Kubernetes secrets, Vault or AWS Secrets Manager.

### Answer
```java
@Validated
@ConfigurationProperties(prefix = "payments.client")
public record PaymentClientProps(@NotBlank String baseUrl, @NotNull Duration timeout, @Min(1) int maxRetries) {}
// enable with @EnableConfigurationProperties(PaymentClientProps.class) or @ConfigurationPropertiesScan
```
- Relaxed binding: `PAYMENTS_CLIENT_BASEURL` env var maps to `payments.client.base-url`: perfect for Kubernetes.
- Secrets come from a secret manager or mounted Kubernetes Secrets (`spring.config.import=optional:configtree:/etc/secrets/`), never committed files.
- `@RefreshScope` (Spring Cloud) or restarts for config changes; most teams prefer immutable config + rolling restart.

### How to say it in the interview
"Boot merges property sources with a clear precedence, so environment variables and command-line arguments override files, and profiles hold environment-specific settings. For anything beyond a single value I use type-safe @ConfigurationProperties, often as records, with relaxed binding, Duration conversion and @Validated so bad configuration fails at startup. Secrets come from the environment or a secret manager, never from committed files."

### Key points
- Property source precedence
- Profiles for environments
- Typed, validated ConfigurationProperties
- Secrets from external stores

### Mistakes
- Dozens of `@Value` strings with no validation; failing at runtime instead of startup.

### Follow-ups
- How do you avoid leaking secrets through `/actuator/env`? (Sanitisation, don't expose `env` publicly.)

## Embedded servers and the Spring MVC request lifecycle
id: spring-mvc-request-lifecycle
level: Medium
time: 10
tags: dispatcherservlet, embedded tomcat, handler mapping, filters, interceptors, message converters
related: spring-filters-interceptors, spring-exception-handling, spring-security-filter-chain

### Quick
Request → embedded Tomcat connector thread → **servlet filter chain** (including Spring Security's `FilterChainProxy`) → `DispatcherServlet` → `HandlerMapping` finds the controller method → `HandlerInterceptor.preHandle` → `HandlerAdapter` resolves arguments (`@PathVariable`, `@RequestBody` via `HttpMessageConverter`/Jackson, validation) → controller → return value written by a message converter → `postHandle`/`afterCompletion` → exception resolvers on errors (`@ControllerAdvice`).

### Explanation
Spring Boot starts an **embedded server** (Tomcat by default; Jetty or Undertow optional) inside your application, so the app is a self-contained jar. Each incoming HTTP request is handled by a thread from Tomcat's pool (200 by default) and passes through these steps:

![Path of an HTTP request through Spring MVC](illus:spring-mvc)

1. **Servlet filters** run first (Spring Security's filter chain, CORS, logging, tracing).
2. The **`DispatcherServlet`** (Spring MVC's front controller) receives the request.
3. **`HandlerMapping`** finds which controller method matches the URL and HTTP method.
4. **`HandlerInterceptor.preHandle`** runs (if any).
5. A **`HandlerAdapter`** invokes the method: **argument resolvers** build parameters (`@PathVariable`, `@RequestParam`, `@RequestBody` read by an `HttpMessageConverter` such as Jackson), and **validation** runs for `@Valid` arguments.
6. Your controller → service → repository code executes.
7. The return value is written by a message converter (JSON for `@RestController`), or a view is rendered.
8. **Exceptions** at any point are handled by `HandlerExceptionResolver`s, including your `@ControllerAdvice`.
9. Interceptors' `postHandle`/`afterCompletion` run, filters complete, the response is sent.

Knowing this tells you **where to put things**: authentication in filters; per-handler concerns (logging which controller ran, locale) in interceptors; request-body validation with `@Valid`; error mapping in `@ControllerAdvice`.

### Answer
- Tomcat thread pool (`server.tomcat.threads.max`, default 200) and accept queue bound concurrency; with virtual threads each request gets its own virtual thread.
- Content negotiation picks the converter from `Accept`/`Content-Type`.
- Async (`Callable`, `DeferredResult`, `CompletableFuture` return types) releases the container thread while work continues.
- Graceful shutdown: `server.shutdown=graceful` + `spring.lifecycle.timeout-per-shutdown-phase`.

### How to say it in the interview
"Boot runs an embedded Tomcat; each request runs on a Tomcat worker thread, goes through servlet filters like the security chain, reaches the DispatcherServlet, which uses HandlerMapping to find the controller method, runs interceptors, resolves and validates arguments with message converters, invokes the method, writes the result with Jackson, and routes any exception to exception resolvers and @ControllerAdvice before filters complete."

### Key points
- Filter chain before DispatcherServlet
- HandlerMapping → HandlerAdapter → converters
- Interceptors around the handler
- Exception resolution
- Thread pool limits

### Mistakes
- Putting authentication in an interceptor instead of the security filter chain.

### Follow-ups
- Where would you log request IDs, and how do they reach every log line? (A filter that sets MDC; Micrometer Tracing does it for trace IDs.)

## Filters vs interceptors (servlet filters and security filters)
id: spring-filters-interceptors
level: Medium
time: 6
tags: filter, interceptor, onceperrequestfilter, security filters
related: spring-mvc-request-lifecycle, spring-security-filter-chain

### Quick
**Filters** are servlet-level: they see every request (static resources, errors), can wrap or replace the request/response and run before Spring MVC. **Interceptors** are Spring MVC-level: they know which handler (controller method) will run and are ideal for handler-aware cross-cutting logic. Security belongs in the security filter chain.

### Explanation
Both let you run code around requests, at different levels:

**Servlet `Filter`** (Servlet API, outside Spring MVC)
- Runs **before the `DispatcherServlet`** for every request, including static resources and requests that never reach a controller.
- Can wrap or replace the request/response (read the body, add headers, compress) and can stop the chain.
- Good for: security (Spring Security is a chain of filters), CORS, request/correlation ids, request logging, rate limiting, tracing.
- In Boot, a `@Component` implementing `Filter` (or `OncePerRequestFilter`) is registered automatically; order with `@Order` or `FilterRegistrationBean`.

**Spring MVC `HandlerInterceptor`** (inside Spring MVC)
- Runs **after the handler is chosen**, so it knows which controller method will run (you can read its annotations).
- `preHandle` (can block), `postHandle` (after the controller, before rendering), `afterCompletion` (always, even on errors).
- Good for: per-controller concerns like checking a custom annotation, adding model attributes, timing controller execution, tenant resolution based on the route.

**Spring Security filters** are servlet filters managed by Spring through `DelegatingFilterProxy` → `FilterChainProxy` → one or more `SecurityFilterChain`s, each a list of security filters.

### Answer
| | Filter | HandlerInterceptor |
|---|---|---|
| Layer | Servlet container | Spring MVC |
| Sees | all requests | mapped handler requests |
| Knows handler? | no | yes (`HandlerMethod`) |
| Can wrap body | yes | no |
| Typical use | logging/MDC, CORS, compression, auth (security chain) | per-endpoint auditing, locale, rate-limit annotations |

- Extend `OncePerRequestFilter` to avoid double execution on forwards/async dispatches.
- Order filters with `@Order` or `FilterRegistrationBean`.

### How to say it in the interview
"Filters are part of the servlet container and run before the DispatcherServlet for every request; they can wrap or short-circuit the request, so they suit security, CORS, correlation ids and logging, and Spring Security itself is a filter chain. Interceptors are Spring MVC components that run after handler mapping, so they know the target controller method, which suits handler-specific logic and timing."

### Key points
- Layer and visibility differences
- Handler awareness
- OncePerRequestFilter

### Mistakes
- Reading the request body in a filter without caching it (`ContentCachingRequestWrapper`), leaving the controller with an empty stream.

### Follow-ups
- How would you implement per-endpoint rate limiting with annotations?

## Global exception handling in Spring Boot
id: spring-exception-handling
level: Medium
time: 8
tags: controlleradvice, exceptionhandler, problemdetail, error handling
compile: no
related: java-exceptions, spring-validation, rest-api-design

### Quick
Use `@RestControllerAdvice` with `@ExceptionHandler` methods to translate exceptions into consistent HTTP responses in one place. Since Spring 6 / Boot 3, return RFC 9457 `ProblemDetail` (`application/problem+json`). Map domain exceptions to 4xx, unexpected ones to 500 with a correlation ID and no stack trace in the body.

### Explanation
Without central handling, exceptions either leak as generic 500 errors with stack traces or force try/catch in every controller. Spring Boot's approach:

- **`@RestControllerAdvice`** class with **`@ExceptionHandler`** methods maps exception types to responses in one place. Example mappings:
  - `OrderNotFoundException` → 404
  - `MethodArgumentNotValidException` (failed `@Valid`) → 400 with field errors
  - `OptimisticLockingFailureException` / duplicate key → 409 Conflict
  - `AccessDeniedException` → 403 (usually handled by Spring Security)
  - any other `Exception` → 500 with a generic message (log the stack trace, don't send it).
- **`ProblemDetail`** (RFC 9457, built into Spring 6) is the standard error body: `type`, `title`, `status`, `detail`, `instance`, plus custom properties like an error `code` and a `traceId`. Enable `spring.mvc.problemdetails.enabled=true` or extend `ResponseEntityExceptionHandler` for consistent handling of Spring's own exceptions.
- `@ResponseStatus` on an exception class is a quick alternative for simple cases.

**Good practice**
- Stable, documented **error codes** clients can program against (`ORDER_ALREADY_PAID`), separate from human messages.
- Never expose internals (SQL, stack traces, class names).
- Log server errors once, with the trace id; client errors (4xx) at a lower level.

### Answer
```java
@RestControllerAdvice
class ApiErrors {
    @ExceptionHandler(OrderNotFoundException.class)
    ProblemDetail notFound(OrderNotFoundException e) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, e.getMessage());
        pd.setProperty("code", "ORDER_NOT_FOUND");
        return pd;
    }
    @ExceptionHandler(MethodArgumentNotValidException.class)
    ProblemDetail invalid(MethodArgumentNotValidException e) {
        ProblemDetail pd = ProblemDetail.forStatus(HttpStatus.BAD_REQUEST);
        pd.setProperty("errors", e.getFieldErrors().stream().map(f -> Map.of("field", f.getField(), "message", f.getDefaultMessage())).toList());
        return pd;
    }
}
```
- Stable machine-readable error **codes** let clients react without parsing messages (useful for rolling out new business errors per API version).
- Log 5xx with stack traces server-side; return a trace ID to the client.

### How to say it in the interview
"I centralise error handling in a @RestControllerAdvice with @ExceptionHandler methods that map domain and framework exceptions to status codes, returning RFC 9457 ProblemDetail bodies with a stable error code and the trace id. Validation errors become 400 with field details, conflicts 409, missing resources 404, and anything unexpected a generic 500 that's logged once without leaking internals."

### Key points
- Centralised translation
- ProblemDetail standard
- Stable error codes
- No internals leaked in 5xx bodies

### Mistakes
- try/catch in every controller; returning 200 with an error flag.

### Follow-ups
- How do errors thrown in a filter get handled? (They bypass `@ControllerAdvice`; use `HandlerExceptionResolver` or the security entry point.)

## Validation with Bean Validation
id: spring-validation
level: Easy
time: 6
tags: validation, jakarta validation, valid, validated, constraints
related: spring-exception-handling

### Quick
Annotate DTO fields with Jakarta constraints (`@NotBlank`, `@Email`, `@Size`, `@Positive`, `@Pattern`) and the controller parameter with `@Valid`; failures raise `MethodArgumentNotValidException` (400). Use `@Validated` on a class for method-level validation of `@PathVariable`/`@RequestParam` and services, and groups or custom `ConstraintValidator`s for complex rules.

### Explanation
**Bean Validation** (Jakarta Validation, implemented by Hibernate Validator) lets you declare rules on fields and have them checked automatically.

- Annotate DTO fields: `@NotBlank String name`, `@Email String email`, `@Positive long amount`, `@Size(max = 500)`, `@Pattern`, `@Past`, `@Valid` on nested objects/lists to cascade.
- Put **`@Valid`** (or `@Validated`) on the `@RequestBody` parameter. If validation fails, Spring throws `MethodArgumentNotValidException` before your code runs; map it to a 400 with the list of field errors.
- Validate **path and query parameters** by putting `@Validated` on the controller class and constraints on the parameters (`@Min(1) int page`); failures throw `ConstraintViolationException` (or `HandlerMethodValidationException` in Spring 6.1+).
- **Service-layer** validation: `@Validated` on a service class validates method parameters too.
- **Groups** apply different rules for create vs update.
- **Custom constraints**: an annotation plus a `ConstraintValidator`, e.g. `@ValidCurrency` or a class-level `@ValidDateRange` that checks `from < to`.

**Which checks belong where**: Bean Validation for **shape** (required, format, ranges). Business rules that need the database or state ("email not already registered", "order can be cancelled") belong in the service layer, raising domain exceptions.

### Answer
- Validate at the boundary (DTOs), keep invariants in the domain (constructors, value objects); don't validate JPA entities as your only defence.
- Cross-field rules: class-level custom constraint.
- Nested objects need `@Valid` on the field to cascade.

### How to say it in the interview
"I put Jakarta Bean Validation annotations on request DTOs and @Valid on the controller parameters, so invalid input is rejected with a 400 listing field errors before business logic runs. I use @Validated for path and query parameters and service methods, groups for create versus update, and custom constraints for cross-field rules. Rules that need data, like uniqueness or state transitions, stay in the service layer."

### Key points
- @Valid on request bodies, @Validated for method validation
- Custom validators
- Boundary vs domain validation

### Mistakes
- Forgetting `@Valid` on nested collections.

### Follow-ups
- How do you validate that `endDate > startDate`?

## Actuator, health checks and custom health indicators
id: spring-actuator-health
level: Medium
time: 8
tags: actuator, health, readiness, liveness, metrics, micrometer
compile: no
related: k8s-probes, observability-micrometer-otel

### Quick
Actuator exposes operational endpoints: `/health`, `/metrics` (Micrometer), `/prometheus`, `/info`, `/loggers`, `/threaddump`, `/heapdump`. In Kubernetes use the **liveness** and **readiness** health groups separately: readiness reflects ability to serve (dependencies), liveness only whether the process is stuck. Add `HealthIndicator` beans for custom checks.

### Explanation
**Spring Boot Actuator** adds production endpoints to your app:
- `/actuator/health` (overall status, plus components: database, disk, Redis, Kafka…),
- `/actuator/metrics` and `/actuator/prometheus` (Micrometer metrics for Prometheus),
- `/actuator/info`, `/loggers` (change log levels at runtime), `/threaddump`, `/heapdump`, `/env`, `/configprops`, `/mappings`.

**Security**: expose only what you need (`management.endpoints.web.exposure.include=health,info,prometheus`), put management endpoints on a separate port or behind authentication, and never expose `env`, `heapdump` or `configprops` publicly (they can leak secrets).

**Kubernetes probes**: Boot provides `/actuator/health/liveness` and `/actuator/health/readiness`.
- **Liveness**: "is the process healthy, or should it be restarted?" Keep it simple; **don't include external dependencies**, or a database outage would make Kubernetes restart every pod, making things worse.
- **Readiness**: "can this instance serve traffic right now?" Can include critical dependencies and warm-up state; a failing readiness probe removes the pod from the load balancer without restarting it.

**Custom health indicator**: implement `HealthIndicator` (return `Health.up()` / `Health.down().withDetail(...)`), e.g. check that a required downstream service or a Kafka consumer is healthy, and assign it to the readiness group if it should affect traffic.

### Answer
```java
@Component
class LedgerHealth implements HealthIndicator {
    private final LedgerClient client;
    LedgerHealth(LedgerClient client) { this.client = client; }
    @Override public Health health() {
        return client.ping(Duration.ofMillis(300))
            ? Health.up().build()
            : Health.down().withDetail("ledger", "unreachable").build();
    }
}
```
- `management.endpoint.health.probes.enabled=true` → `/actuator/health/liveness` and `/readiness`.
- **Never** put downstream dependency checks in liveness: a DB blip would restart every pod and turn an outage into a crash loop.
- Expose management on a separate port and restrict sensitive endpoints (`heapdump`, `env`).

### How to say it in the interview
"Actuator exposes health, metrics, Prometheus scraping, loggers and diagnostics endpoints. I expose only the needed ones, secured or on a management port. For Kubernetes I use the liveness and readiness groups: liveness stays free of external dependencies so a database outage doesn't trigger restarts, while readiness can include critical dependencies. I write custom HealthIndicators for important downstreams."

### Key points
- Key endpoints and Micrometer
- Liveness vs readiness semantics
- Custom HealthIndicator with timeouts
- Secure management endpoints

### Mistakes
- Exposing `/actuator/heapdump` publicly (secrets, PII).

### Follow-ups
- What should readiness do during graceful shutdown? (Report OUT_OF_SERVICE first so traffic drains.)

## REST API design in Spring Boot
id: spring-rest-api
level: Medium
time: 8
tags: rest, controller, responseentity, dto, pagination, openapi
compile: no
related: rest-api-design, api-pagination, spring-exception-handling

### Quick
Keep controllers thin (HTTP mapping, validation, status codes), map between DTOs and domain objects, return proper status codes (`201` + `Location` on create, `204` on delete), paginate collections, version the API, and document with OpenAPI (springdoc).

### Explanation
A clean Spring Boot REST API usually follows these conventions:

- **Resource-oriented URLs and HTTP verbs**: `GET /orders/{id}`, `POST /orders`, `PATCH /orders/{id}`, `DELETE /orders/{id}`; nouns, plural, no verbs in paths (except clear actions like `POST /orders/{id}/cancel`).
- **Layering**: controller (HTTP mapping, validation, status codes) → service (business logic, transactions) → repository (data access). Controllers stay thin.
- **DTOs, not entities**, in requests and responses (records work well). Exposing JPA entities leaks internal structure, risks lazy-loading exceptions and accidental over-posting (mass assignment). Map with MapStruct or simple methods.
- **Correct status codes**: 201 with a `Location` header on create, 204 for deletes, 400/404/409/422 for client errors, `ResponseEntity` when you need headers/status control.
- **Pagination** (`Pageable`, or cursor-based for large data), filtering and sorting with whitelisted fields.
- **Idempotency** for retried POSTs (idempotency key header).
- **Versioning** strategy (`/v1/…` or headers), **OpenAPI** documentation (springdoc-openapi).
- **Errors** via `@RestControllerAdvice` with `ProblemDetail`.
- **Security**: authentication on every endpoint by default, method-level authorisation for ownership rules.

**Example**: `POST /api/v1/orders` with a validated `CreateOrderRequest` returns `201 Created`, `Location: /api/v1/orders/123`, and an `OrderResponse` DTO; a duplicate request with the same `Idempotency-Key` returns the same order.

### Answer
```java
@RestController
@RequestMapping("/api/v1/orders")
class OrderController {
    private final OrderService service;
    OrderController(OrderService service) { this.service = service; }

    @PostMapping
    ResponseEntity<OrderResponse> create(@Valid @RequestBody CreateOrderRequest req,
                                         @RequestHeader("Idempotency-Key") String key) {
        OrderResponse created = service.create(req, key);
        return ResponseEntity.created(URI.create("/api/v1/orders/" + created.id())).body(created);
    }
    @GetMapping
    Page<OrderResponse> list(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return service.list(PageRequest.of(page, Math.min(size, 100)));
    }
}
```
- Never expose JPA entities directly (lazy-loading exceptions, over-posting, leaking internals).
- Cap page sizes; prefer cursor pagination for large or fast-changing data ([[api-pagination]]).

### How to say it in the interview
"I design resource-oriented endpoints with proper verbs and status codes, keep controllers thin over a service layer, use request and response DTOs instead of entities, validate input with Bean Validation, return 201 with Location on create, paginate collections, support idempotency keys for retried POSTs, document with OpenAPI, version the API and centralise errors as ProblemDetail."

### Key points
- Thin controllers, DTO mapping
- Correct status codes and Location header
- Pagination caps and idempotency keys
- OpenAPI documentation

### Mistakes
- Returning entities with bidirectional relations (infinite JSON recursion).

### Follow-ups
- How do you make POST /orders safe to retry? ([[idempotency]])

## Testing Spring Boot applications
id: spring-boot-testing
level: Medium
time: 8
tags: testing, springboottest, webmvctest, datajpatest, testcontainers, mockito
related: spring-rest-api

### Quick
Use the narrowest slice that proves the behaviour: plain unit tests with Mockito for services; `@WebMvcTest` (controllers + MockMvc, services mocked with `@MockitoBean`); `@DataJpaTest` with **Testcontainers** for repositories and queries against the real database engine; `@SpringBootTest` sparingly for end-to-end wiring. Contract tests guard service boundaries.

### Explanation
A good test suite mixes fast focused tests with fewer, slower integration tests (the test pyramid).

| Test type | Tool | What it loads | Use for |
|---|---|---|---|
| Unit test | JUnit 5 + Mockito, no Spring | Nothing; you call the constructor | Business logic in services, strategies, mappers |
| Web slice | `@WebMvcTest(OrderController.class)` + `MockMvc` | MVC layer only; services are `@MockitoBean`s | Request mapping, validation, status codes, JSON shape, security rules |
| Data slice | `@DataJpaTest` | JPA, repositories, an embedded or Testcontainers DB | Queries, mappings, constraints |
| JSON | `@JsonTest` | Jackson | Serialisation format |
| Full integration | `@SpringBootTest` (+ `webEnvironment = RANDOM_PORT`) | Whole context | End-to-end flows, wiring, transactions |
| Real dependencies | **Testcontainers** (`@ServiceConnection`) | Real PostgreSQL, Kafka, Redis in Docker | Behaviour that differs from H2/mocks |
| HTTP dependencies | WireMock / MockRestServiceServer | Fake external APIs | Timeouts, error responses from partners |

**Tips**
- Prefer **Testcontainers** over H2 for database tests: SQL dialects, constraints and locking differ.
- Reuse the Spring context across tests (same configuration) to keep `@SpringBootTest` suites fast; avoid unnecessary `@DirtiesContext`.
- Inject a `Clock` so time-dependent logic is deterministic.
- Test the security rules explicitly (`@WithMockUser`, JWT test support).

### Answer
- Testcontainers + `@ServiceConnection` (Boot 3.1+) wires a real Postgres/Kafka/Redis container automatically.
- H2 hides dialect differences (JSONB, locking, `ON CONFLICT`); use the real engine for persistence tests.
- Context caching: identical test configurations reuse one context; scattered `@MockitoBean`s fragment the cache and slow the suite.
- `@MockBean` is deprecated in Boot 3.4 in favour of `@MockitoBean`.
- Test transactions roll back by default; that can hide flush-time constraint errors (call `flush()`).

### How to say it in the interview
"I keep most tests as plain JUnit and Mockito unit tests of services, use slices like @WebMvcTest with MockMvc for controllers and validation and @DataJpaTest for repositories, and a smaller set of @SpringBootTest integration tests. For databases, Kafka or Redis I use Testcontainers rather than H2, and WireMock for external HTTP APIs, while reusing the context to keep the suite fast."

### Key points
- Test pyramid with slices
- Testcontainers over H2
- Context caching
- Flush to surface constraint errors

### Mistakes
- Every test is a `@SpringBootTest` → slow, flaky suite.

### Follow-ups
- How do you test a Kafka consumer's retry and dead-letter behaviour?
