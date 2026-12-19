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

### Answer
- Example: `DataSourceAutoConfiguration` activates when a JDBC driver and `DataSource` class are present and no `DataSource` bean exists; it binds `spring.datasource.*`.
- Debug which configs applied: `--debug` or `debug=true` prints the **conditions evaluation report**; Actuator `/actuator/conditions` exposes it.
- Exclude: `@SpringBootApplication(exclude = DataSourceAutoConfiguration.class)` or `spring.autoconfigure.exclude`.
- Before Boot 2.7 the list lived in `spring.factories`.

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

### Answer
- Version alignment comes from the parent POM or `dependencyManagement` import; override a version with a property (`<jackson-bom.version>`), carefully.
- Swap embedded servers by excluding `spring-boot-starter-tomcat` and adding `-jetty`/`-undertow`.
- Custom company starters standardise logging, tracing and security across services.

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

### Answer
```text
@Bean
@ConditionalOnProperty(prefix = "payments", name = "provider", havingValue = "stripe")
PaymentProvider stripeProvider(...) { ... }
```
- `@ConditionalOnMissingBean` in your own app code is order-sensitive; it's meant for auto-configurations (processed after user configs).
- These are startup-time decisions; runtime toggles need a feature-flag system.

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

### Answer
- Tomcat thread pool (`server.tomcat.threads.max`, default 200) and accept queue bound concurrency; with virtual threads each request gets its own virtual thread.
- Content negotiation picks the converter from `Accept`/`Content-Type`.
- Async (`Callable`, `DeferredResult`, `CompletableFuture` return types) releases the container thread while work continues.
- Graceful shutdown: `server.shutdown=graceful` + `spring.lifecycle.timeout-per-shutdown-phase`.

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

### Answer
- Validate at the boundary (DTOs), keep invariants in the domain (constructors, value objects); don't validate JPA entities as your only defence.
- Cross-field rules: class-level custom constraint.
- Nested objects need `@Valid` on the field to cascade.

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

### Answer
- Testcontainers + `@ServiceConnection` (Boot 3.1+) wires a real Postgres/Kafka/Redis container automatically.
- H2 hides dialect differences (JSONB, locking, `ON CONFLICT`); use the real engine for persistence tests.
- Context caching: identical test configurations reuse one context; scattered `@MockitoBean`s fragment the cache and slow the suite.
- `@MockBean` is deprecated in Boot 3.4 in favour of `@MockitoBean`.
- Test transactions roll back by default; that can hide flush-time constraint errors (call `flush()`).

### Key points
- Test pyramid with slices
- Testcontainers over H2
- Context caching
- Flush to surface constraint errors

### Mistakes
- Every test is a `@SpringBootTest` → slow, flaky suite.

### Follow-ups
- How do you test a Kafka consumer's retry and dead-letter behaviour?
