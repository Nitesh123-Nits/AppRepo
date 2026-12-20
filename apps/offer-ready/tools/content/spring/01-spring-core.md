title: Spring Core
blurb: IoC, dependency injection, bean lifecycle and scopes, stereotypes, proxies and AOP: the container under every Spring Boot app.
group: Spring

<!-- roadmap:start -->
### Spring Boot roadmap
Work down the core path in order. Finish the **must know** topics on the left of each step before moving on; the **go deeper** topics on the right are what separates a good answer from a senior one. Tap the roadmap to enlarge it.

![Spring Boot roadmap: core path down the middle, must-know topics on the left, go-deeper topics on the right](illus:roadmap-spring)

1. **Core container** · [[spring-core|Spring Core]]: IoC & DI, Bean lifecycle, Bean scopes, Stereotypes. *Go deeper:* Proxies & AOP, BeanPostProcessor.
2. **Spring Boot** · [[spring-boot|Spring Boot]]: Auto-configuration, Starters, Profiles & properties, Actuator. *Go deeper:* Conditional annotations, Custom starters.
3. **REST layer** · [[spring-boot|Spring Boot]]: MVC request lifecycle, Validation, Exception handling, Filters vs interceptors. *Go deeper:* Embedded servers, API design in Boot.
4. **Data & persistence** · [[spring-data-persistence|Spring Data and Persistence]]: JPA & repositories, @Transactional, N+1 problem, Propagation & isolation. *Go deeper:* Locking, Connection pool tuning.
5. **Security** · [[spring-security|Spring Security]]: Filter chain, JWT authentication, OAuth2 / OIDC, Method security. *Go deeper:* CSRF & CORS, Resource server.
6. **Testing** · [[spring-boot|Spring Boot]]: Unit vs slice tests, @SpringBootTest. *Go deeper:* Testcontainers.
7. **Microservices** · [[microservices|Microservices Architecture]]: Gateway & discovery, Resilience4j, Kafka with Spring. *Go deeper:* Observability, Config management.
<!-- roadmap:end -->

## What are IoC and dependency injection, and which injection style should you use?
id: spring-ioc-di
level: Easy
time: 7
tags: ioc, dependency injection, constructor injection, applicationcontext
compile: no
related: spring-bean-lifecycle, spring-applicationcontext-beanfactory

### Quick
**Inversion of Control**: the container, not your code, creates objects and wires their dependencies. **Dependency injection** is how it does it. Prefer **constructor injection**: dependencies are explicit, fields can be `final`, objects are never half-built, and tests can construct them without Spring. Field injection hides dependencies and needs reflection.

### Explanation
In plain Java, a class creates what it needs: `new OrderRepository()`, `new EmailClient(...)`. **Inversion of Control (IoC)** flips that: a container (Spring's `ApplicationContext`) creates the objects, called **beans**, and **hands each one its dependencies**. Your class just declares what it needs; that hand-over is **dependency injection (DI)**.

![The container builds the object graph; your classes only declare what they need](illus:spring-ioc)

Why it helps:
- **Loose coupling**: `OrderService` depends on a `PaymentGateway` interface; Spring injects whichever implementation is configured (Razorpay in prod, a fake in tests).
- **Testability**: you can construct the class in a unit test with mocks, no container needed.
- **Lifecycle and cross-cutting features**: since Spring creates the objects, it can wrap them in proxies for transactions, security, caching and metrics.

**Three injection styles**
| Style | How | Verdict |
|---|---|---|
| Constructor | dependencies are constructor parameters (one constructor needs no `@Autowired`) | **Preferred**: required, `final`, immutable, easy to test, fails fast at startup |
| Setter | `@Autowired` setter | For truly optional or reconfigurable dependencies |
| Field | `@Autowired` on a private field | Avoid: hidden dependencies, needs reflection in tests, can't be final |

**Example**: `@Service class OrderService { private final OrderRepository repo; private final PaymentGateway payments; OrderService(OrderRepository repo, PaymentGateway payments) {…} }`. With Lombok, `@RequiredArgsConstructor` generates that constructor.

A side benefit of constructor injection: a class with eight constructor parameters is visibly doing too much, a signal to split it.

### Answer
```java
@Service
public class OrderService {
    private final PaymentClient payments;
    private final OrderRepository orders;

    public OrderService(PaymentClient payments, OrderRepository orders) {  // single constructor: no @Autowired needed
        this.payments = payments;
        this.orders = orders;
    }
}
```
- Setter injection for genuinely optional dependencies.
- Too many constructor parameters is a design smell (class does too much), not a reason to switch to field injection.
- DI enables swapping implementations (`@Profile`, `@ConditionalOnProperty`), mocking in tests, and AOP proxies wrapping beans transparently.

### How to say it in the interview
"IoC means the Spring container creates and wires objects instead of classes creating their own dependencies; DI is how it hands them in. I use constructor injection: dependencies are explicit, final and required, the bean fails fast if something's missing, and unit tests just call the constructor with mocks. Setter injection is for optional dependencies, and I avoid field injection."

### Key points
- IoC = container controls creation and wiring
- Constructor injection: immutability, explicitness, testability
- Optional deps via setters
- Many parameters = SRP smell

### Mistakes
- Calling `new` on a Spring-managed class and wondering why `@Transactional` or injected fields don't work.

### Follow-ups
- How does Spring choose between two beans of the same type? ([[spring-qualifier-primary-lazy]])

## Bean lifecycle: from definition to destruction
id: spring-bean-lifecycle
level: Medium
time: 10
tags: bean lifecycle, postconstruct, beanpostprocessor, initializingbean, predestroy
related: spring-proxies-aop, spring-ioc-di

### Quick
Bean definition registered → `BeanFactoryPostProcessor`s may modify definitions → instantiate → inject dependencies → `*Aware` callbacks → `BeanPostProcessor.postProcessBeforeInitialization` → `@PostConstruct` / `afterPropertiesSet` / `initMethod` → `postProcessAfterInitialization` (**where AOP proxies are created**) → bean in use → on shutdown `@PreDestroy` / `destroy()`.

### Explanation
A bean goes through a well-defined sequence, and knowing it explains a lot of Spring "magic":

1. **Bean definition**: Spring reads configuration (component scanning, `@Bean` methods, auto-configuration) and builds a recipe for each bean. `BeanFactoryPostProcessor`s can modify these recipes before any bean exists (e.g. resolving `${…}` placeholders).
2. **Instantiation**: the constructor runs (constructor injection happens here).
3. **Populate properties**: setter/field injection.
4. **Aware callbacks**: `BeanNameAware`, `ApplicationContextAware` etc., if implemented.
5. **`BeanPostProcessor.postProcessBeforeInitialization`** for every bean.
6. **Initialisation**: `@PostConstruct` method, then `InitializingBean.afterPropertiesSet()`, then a custom `initMethod`.
7. **`BeanPostProcessor.postProcessAfterInitialization`**: this is where **proxies are created** (AOP for `@Transactional`, `@Async`, `@Cacheable`). The object other beans receive may be the proxy, not your raw instance.
8. Bean is **ready**; the context publishes `ContextRefreshedEvent`, then `ApplicationReadyEvent` in Boot.
9. On shutdown: `@PreDestroy`, `DisposableBean.destroy()`, custom `destroyMethod` (singletons only; Spring doesn't destroy prototype beans).

**Practical uses**: validate configuration or warm a cache in `@PostConstruct` (but avoid slow remote calls there, which delay startup; `ApplicationReadyEvent` is often better); close resources in `@PreDestroy`; know that calling a `@Transactional` method from `@PostConstruct` on the same bean won't be transactional (the proxy isn't in the call path).

### Answer
- `BeanFactoryPostProcessor` works on metadata (e.g. resolving `${}` placeholders); `BeanPostProcessor` works on instances.
- Because the proxy is created in `postProcessAfterInitialization`, a `@Transactional` method called from `@PostConstruct` on `this` is **not** transactional.
- `SmartLifecycle` / `ApplicationRunner` / `@EventListener(ApplicationReadyEvent.class)` are better places for startup work that needs the full context (and proxies).
- Prototype beans: Spring doesn't call destroy callbacks.

### How to say it in the interview
"Spring first builds bean definitions, which BeanFactoryPostProcessors can modify. Then for each bean it instantiates it, injects dependencies, calls Aware callbacks, runs BeanPostProcessors before initialisation, calls @PostConstruct and other init methods, and runs BeanPostProcessors after initialisation, which is where AOP proxies are created. On shutdown it calls @PreDestroy for singletons. That's why proxies, @PostConstruct timing and destruction of prototypes behave the way they do."

### Key points
- Ordered phases with the two post-processor kinds
- Proxies are created after initialisation
- Where to run startup logic
- Prototype destruction is your job

### Mistakes
- Doing heavy I/O in `@PostConstruct` (slow startup, failing readiness with confusing errors).

### Follow-ups
- How would you write a `BeanPostProcessor` that times every method of beans annotated with `@Timed`?

## Bean scopes
id: spring-bean-scopes
level: Easy
time: 6
tags: bean scope, singleton, prototype, request scope, scoped proxy
related: spring-bean-lifecycle, java-thread-safety

### Quick
`singleton` (default, one per container, shared by all threads, so keep it stateless), `prototype` (new instance per lookup), and web scopes `request`, `session`, `application`, `websocket`. Injecting a shorter-lived bean into a singleton needs a **scoped proxy** or `ObjectProvider`, otherwise the singleton keeps the first instance forever.

### Explanation
A **scope** defines how many instances of a bean Spring creates and how long they live.

| Scope | Instances | Typical use |
|---|---|---|
| `singleton` (default) | One per application context | Services, repositories, controllers, clients |
| `prototype` | New instance every time it's requested | Stateful helpers, builders |
| `request` | One per HTTP request | Request-specific data |
| `session` | One per HTTP session | User session data |
| `application` | One per `ServletContext` | Rarely used |
| `websocket` | One per WebSocket session | |

**Singleton ≠ GoF Singleton**: Spring makes one instance per container; the class itself is a normal class. Because one instance serves all requests concurrently, **singletons must be stateless or thread-safe**: never keep per-request data (current user, request id) in fields.

**Injecting a shorter-lived bean into a singleton**: a singleton is created once, so if it gets a prototype or request-scoped bean injected, it keeps that **same instance forever**. Solutions:
- `ObjectProvider<T>` / `Provider<T>` and call `getObject()` each time you need a fresh one,
- a **scoped proxy** (`@Scope(value = "request", proxyMode = ScopedProxyMode.TARGET_CLASS)`): Spring injects a proxy that looks up the current request's instance on every call,
- `@Lookup` method injection.

**Prototype lifecycle**: Spring creates and initialises them but doesn't call their destroy callbacks; the caller is responsible for cleanup.

### Answer
- Prototype into singleton: injected once at creation. Fix with `ObjectProvider<T>.getObject()` per use, `@Lookup` methods, or `@Scope(value = "prototype", proxyMode = TARGET_CLASS)`.
- Request-scoped beans are thread-confined by nature; singletons are not.
- Spring singleton ≠ GoF singleton: one per container, not per JVM.

### How to say it in the interview
"Singleton is the default: one instance per context shared by all requests, so it must be stateless or thread-safe. Prototype creates a new instance per lookup, and web scopes give one per request or session. If a singleton needs a shorter-lived bean, direct injection captures a single instance forever, so I use ObjectProvider or a scoped proxy. Spring doesn't run destroy callbacks for prototypes."

### Key points
- Singleton default and its thread-safety implication
- Scope mismatch problem and fixes
- Container-level singleton

### Mistakes
- Storing per-request data in a singleton field.

### Follow-ups
- How does a request-scoped proxy find the right instance? (It looks it up from `RequestContextHolder` on each call.)

## ApplicationContext vs BeanFactory
id: spring-applicationcontext-beanfactory
level: Easy
time: 5
tags: applicationcontext, beanfactory, events
related: spring-ioc-di

### Quick
`BeanFactory` is the basic container (lazy creation, DI). `ApplicationContext` extends it with eager singleton creation at startup (fail fast), automatic post-processor registration, events (`ApplicationEventPublisher`), i18n (`MessageSource`), resource loading and environment/profiles. Applications always use an `ApplicationContext`.

### Explanation
**`BeanFactory`** is the core IoC container interface: it can create beans, inject dependencies and return beans by name or type. That's the minimum.

**`ApplicationContext`** extends `BeanFactory` and adds what real applications need:
- **eager initialisation** of singletons at startup (configuration errors fail fast, not on first request),
- automatic registration of `BeanPostProcessor`s and `BeanFactoryPostProcessor`s (so annotations like `@Autowired`, `@Transactional`, `@Value` work),
- **events** (`ApplicationEventPublisher`, `@EventListener`),
- **internationalisation** (`MessageSource`),
- **resource loading** (`classpath:`, `file:`),
- **environment and profiles** (`Environment`, `@Profile`, property sources).

In practice you always use an `ApplicationContext`: Spring Boot creates one for you (`AnnotationConfigServletWebServerApplicationContext` for servlet web apps, a reactive one for WebFlux). Plain `BeanFactory` is mainly of historical interest or for extremely constrained environments.

### Answer
- Boot creates `AnnotationConfigServletWebServerApplicationContext` (servlet) or the reactive equivalent.
- Application events: `publisher.publishEvent(new OrderPlaced(id))`, `@EventListener`, `@TransactionalEventListener(phase = AFTER_COMMIT)` to react only after commit, `@Async` listeners for decoupling.
- `spring.main.lazy-initialization=true` speeds startup but moves failures to first use.

### How to say it in the interview
"BeanFactory is the basic container that creates and wires beans lazily. ApplicationContext builds on it with eager singleton creation, automatic BeanPostProcessor registration so annotations work, events, internationalisation, resource loading and the Environment with profiles. Every Spring Boot application runs on an ApplicationContext."

### Key points
- Eager init = fail fast
- Events and TransactionalEventListener
- Lazy init trade-off

### Mistakes
- Publishing integration events inside a transaction with a plain `@EventListener` (fires even if the transaction rolls back).

### Follow-ups
- How would you guarantee an event reaches Kafka if the DB commit succeeds? ([[outbox-pattern]])

## @Component, @Service, @Repository, @Controller, @Configuration and @Bean
id: spring-stereotypes
level: Easy
time: 6
tags: component, service, repository, controller, configuration, bean, stereotype
related: spring-ioc-di, spring-proxies-aop

### Quick
`@Component` marks a class for component scanning; `@Service`, `@Repository`, `@Controller`/`@RestController` are specialisations that document the layer, and `@Repository` also enables **persistence exception translation** into Spring's `DataAccessException` hierarchy. `@Configuration` classes declare `@Bean` factory methods for objects you can't annotate (third-party classes).

### Explanation
These annotations tell Spring "manage this as a bean", and some add behaviour:

- **`@Component`**: generic Spring-managed class, found by component scanning.
- **`@Service`**: a `@Component` for business logic. Functionally the same; it documents intent and can be targeted by aspects.
- **`@Repository`**: a `@Component` for data access, **plus** exception translation: Spring converts database-specific exceptions (e.g. Hibernate, JDBC `SQLException`) into its `DataAccessException` hierarchy, so callers handle consistent exceptions.
- **`@Controller` / `@RestController`**: web layer. `@RestController` = `@Controller` + `@ResponseBody`, so return values are written as JSON instead of resolving a view.
- **`@Configuration`**: a class that declares beans with `@Bean` methods. By default it's proxied (CGLIB) so calling one `@Bean` method from another returns the **same singleton** instead of creating a new object (`proxyBeanMethods = true`; Boot's auto-configurations use `false` for faster startup).
- **`@Bean`**: on a method in a configuration class; the return value becomes a bean. Use it for classes you don't own (an `ObjectMapper`, a `RestClient`, a third-party SDK client) or when construction needs logic.

**Rule of thumb**: annotate your own classes with stereotypes; create third-party objects with `@Bean` in a `@Configuration` class.

### Answer
- `@Configuration` classes are CGLIB-proxied (`proxyBeanMethods = true` by default) so calling one `@Bean` method from another returns the same singleton. `@Configuration(proxyBeanMethods = false)` ("lite mode") is faster to start and used throughout Boot's auto-configurations.
- `@Bean` methods in a plain `@Component` are also lite mode: inter-bean calls create new instances.
- `@RestController` = `@Controller` + `@ResponseBody`.

### How to say it in the interview
"@Component marks a class for component scanning; @Service, @Repository and @Controller are specialisations that express the layer, with @Repository also translating persistence exceptions and @RestController adding @ResponseBody. @Configuration classes hold @Bean methods for objects I don't own or that need custom construction, and they're proxied so inter-bean method calls return the same singleton."

### Key points
- Stereotypes = scanning + semantics
- @Repository exception translation
- Full vs lite @Configuration

### Mistakes
- Calling one `@Bean` method from another in lite mode and getting two instances.

### Follow-ups
- When would you define a bean with `@Bean` instead of `@Component`?

## @Primary, @Qualifier and @Lazy
id: spring-qualifier-primary-lazy
level: Easy
time: 5
tags: primary, qualifier, lazy, ambiguity
related: spring-ioc-di, spring-circular-dependencies

### Quick
With several beans of one type, `@Primary` marks the default and `@Qualifier("name")` picks a specific one at the injection point (qualifier wins over primary). `@Lazy` delays creation until first use; on an injection point it injects a lazy proxy, which also breaks some circular dependencies.

### Explanation
When Spring injects by type and finds **more than one bean** of that type (say `EmailSender` and `SmsSender` both implement `NotificationSender`), it fails with `NoUniqueBeanDefinitionException` unless you tell it which one:

- **`@Primary`** on one bean: "use this one by default when there's ambiguity". Good for a default implementation.
- **`@Qualifier("sms")`** at the injection point (and optionally on the bean): "inject exactly this one". Qualifier wins over primary.
- **Inject them all**: `List<NotificationSender>` or `Map<String, NotificationSender>` (keyed by bean name) to pick dynamically: a neat Strategy-pattern registry.

**`@Lazy`** delays bean creation until first use:
- on a bean: created on first request instead of at startup (faster startup, but configuration errors surface later),
- on an injection point: Spring injects a lazy proxy, which can also break some circular dependencies,
- `spring.main.lazy-initialization=true` makes everything lazy (handy in development, risky in production because the first request pays the cost and errors appear late).

### Answer
- You can inject all implementations: `List<PaymentProvider>` or `Map<String, PaymentProvider>` keyed by bean name: a clean strategy-pattern registry.
- Custom qualifier annotations (`@Qualifier` meta-annotated) are type-safe alternatives to strings.

### How to say it in the interview
"When several beans match a type, @Primary sets the default and @Qualifier picks a specific one at the injection point; I can also inject a List or Map of all implementations to choose at runtime. @Lazy defers creation until first use, either on the bean or via a lazy proxy at the injection point; it speeds up startup but moves failures to runtime, so I use it sparingly."

### Key points
- Primary = default, Qualifier = explicit choice
- Inject List/Map of implementations
- Lazy proxies

### Mistakes
- Relying on parameter names to disambiguate (works only with `-parameters` compilation).

### Follow-ups
- Design a payment-provider selector using an injected `Map<String, PaymentProvider>`.

## Circular dependencies: why do they fail and how do you fix them?
id: spring-circular-dependencies
level: Medium
time: 7
tags: circular dependency, constructor injection, design
related: spring-qualifier-primary-lazy, spring-ioc-di

### Quick
A → B → A cannot be constructed with constructor injection, and Spring Boot 2.6+ forbids circular references by default even with field injection. The real fix is design: extract the shared logic into a third bean, use events, or invert one dependency through an interface. `@Lazy` on one injection point is a tactical workaround.

### Explanation
A circular dependency is A needs B and B needs A (possibly through more beans: A → B → C → A).

**Why it fails with constructor injection**: to construct A, Spring needs a finished B; to construct B, it needs a finished A. There's no order that works, so startup fails with `BeanCurrentlyInCreationException`. Since Spring Boot 2.6, circular references are **prohibited by default** even for field/setter injection (`spring.main.allow-circular-references=false`), because they hide design problems.

**Historically**, with field/setter injection Spring could create A's raw instance, expose an "early reference" through its three-level singleton cache, inject it into B, and finish A later. It worked, but beans could see half-initialised dependencies, and early references interact badly with proxies.

**Fixes, best first**
1. **Redesign**: a cycle usually means responsibilities are tangled. Extract the shared logic into a third bean C that both A and B depend on.
2. **Use events**: instead of A calling B directly, A publishes an event that B listens to.
3. **Invert one dependency** with an interface or callback.
4. As a workaround: `@Lazy` on one injection point (injects a proxy), or `ObjectProvider<B>` to fetch it when needed.

**Example**: `OrderService` calls `PaymentService` to charge, and `PaymentService` calls `OrderService` to mark the order paid. Better: `PaymentService` publishes `PaymentCompleted`, and an order event listener updates the order.

### Answer
- Historically Spring resolved setter/field cycles with "early singleton references" (three-level cache), but proxies made this fragile (the early reference might not be the final proxied bean).
- `spring.main.allow-circular-references=true` re-enables it: treat as technical debt.

### How to say it in the interview
"With constructor injection a cycle can't be resolved because each bean needs the other fully built, and since Boot 2.6 cycles are rejected by default anyway. A cycle usually signals mixed responsibilities, so I break it by extracting a third component, using events, or inverting a dependency; @Lazy or ObjectProvider are only workarounds."

### Key points
- Constructor cycles are unresolvable
- Disallowed by default since Boot 2.6
- Fix the design; @Lazy as a stopgap

### Mistakes
- Switching to field injection just to make the cycle "work".

### Follow-ups
- What design smell does a cycle usually indicate? (Two classes sharing a responsibility that belongs in its own component.)

## How do Spring proxies and AOP work? CGLIB vs JDK dynamic proxies
id: spring-proxies-aop
level: Hard
time: 12
tags: aop, proxy, cglib, jdk dynamic proxy, self-invocation, aspect
compile: no
related: spring-transactional-internals, spring-bean-lifecycle

### Quick
Spring AOP wraps beans in **proxies** at runtime. A JDK dynamic proxy implements the bean's interfaces; a CGLIB proxy subclasses the class (Spring Boot defaults to CGLIB, `proxyTargetClass=true`). Calls go through the proxy, which runs advice (transactions, security, caching, `@Async`, custom aspects) around the real method. Because only external calls pass through the proxy, **self-invocation** (`this.method()`) and `private`/`final` methods are not advised.

### Explanation
**AOP (aspect-oriented programming)** adds behaviour around methods without changing them: transactions, security checks, caching, retries, logging, metrics. In Spring, this works through **proxies**.

When a bean needs such behaviour (it has `@Transactional`, `@Cacheable`, `@Async`, `@PreAuthorize`, or matches a custom `@Aspect`), Spring doesn't hand out your object directly. It creates a **proxy** that wraps it; other beans receive the proxy. When they call a method, the proxy runs the advice (e.g. "begin transaction"), calls your real method, then runs more advice ("commit or roll back").

**Two proxy mechanisms**
- **JDK dynamic proxies**: implement the bean's interfaces. Only interface methods can be intercepted.
- **CGLIB**: generates a subclass of your class at runtime and overrides methods. Works without interfaces. **Spring Boot uses CGLIB by default** (`proxyTargetClass=true`). Can't proxy `final` classes or `final`/`private` methods, which silently won't be intercepted.

**The self-invocation pitfall**: inside the bean, `this.otherMethod()` calls the real object directly, **not through the proxy**, so annotations on `otherMethod` (`@Transactional(REQUIRES_NEW)`, `@Async`, `@Cacheable`) are ignored. Fixes: move the method to another bean (cleanest), inject the bean's own proxy (`@Lazy` self-injection), or use AspectJ weaving.

**Aspect vocabulary**: *aspect* (the class with advice), *advice* (`@Before`, `@AfterReturning`, `@AfterThrowing`, `@Around`), *pointcut* (expression selecting which methods), *join point* (a method execution).

### Answer
```java
@Aspect
@Component
public class TimingAspect {
    @Around("@annotation(com.acme.Timed)")
    public Object time(ProceedingJoinPoint pjp) throws Throwable {
        long start = System.nanoTime();
        try { return pjp.proceed(); }
        finally { log.info("{} took {} µs", pjp.getSignature(), (System.nanoTime() - start) / 1000); }
    }
}
```
- Terms: aspect, advice (`@Before`, `@AfterReturning`, `@AfterThrowing`, `@After`, `@Around`), pointcut, join point (method execution only in Spring AOP).
- CGLIB can't proxy `final` classes/methods; JDK proxies only expose interface methods.
- Fix self-invocation: move the method to another bean, inject the bean's own proxy (`@Lazy` self-reference), or use AspectJ weaving.
- Multiple aspects: order with `@Order`.

### How to say it in the interview
"Spring AOP wraps beans in proxies created by a BeanPostProcessor; the proxy runs advice such as starting a transaction around the real method. Boot uses CGLIB subclass proxies by default, with JDK dynamic proxies as the interface-based alternative; final classes and private or final methods can't be intercepted. The big pitfall is self-invocation: calling another annotated method via this bypasses the proxy, so I move that method to a separate bean."

### Key points
- Runtime proxies, two kinds
- Advice runs only on calls through the proxy
- Self-invocation and private/final limits
- Real uses: @Transactional, @Cacheable, @Async, @PreAuthorize

### Mistakes
- Annotating a private method with `@Transactional` and expecting it to work.

### Follow-ups
- Why does `@Async` on a method called from the same class run synchronously?

## Transaction management in Spring
id: spring-transaction-management
level: Medium
time: 8
tags: transaction management, platformtransactionmanager, declarative, programmatic
related: spring-transactional-internals, spring-transaction-propagation

### Quick
Spring abstracts transactions behind `PlatformTransactionManager` (JPA, JDBC, JTA, reactive variants). Use **declarative** `@Transactional` on public service methods for most code, and `TransactionTemplate` for programmatic control (fine-grained boundaries, transactions inside loops, or around non-proxied code).

### Explanation
A **transaction** groups database operations so they all succeed or all fail. Spring lets you manage transactions **declaratively** with `@Transactional` instead of writing begin/commit/rollback code yourself.

**How it works**: the `@Transactional` bean is proxied. When a method is called through the proxy, the `TransactionInterceptor` asks the **`PlatformTransactionManager`** (e.g. `JpaTransactionManager`, `DataSourceTransactionManager`) to start or join a transaction, binds the connection/EntityManager to the current thread, calls your method, then **commits** on success or **rolls back** if an exception escapes (by default only for unchecked exceptions and `Error`s).

**Settings you should know**
- **propagation**: what happens if a transaction already exists (`REQUIRED` joins it, `REQUIRES_NEW` suspends it and starts a new one, etc.).
- **isolation**: the database isolation level for this transaction.
- **readOnly**: hints to the persistence layer (Hibernate skips dirty checking; some drivers route to replicas).
- **timeout**, **rollbackFor/noRollbackFor**.

**Where to put it**: on **service-layer** methods that represent a business operation (place order = insert order + update inventory + write outbox event), not on controllers or individual repository calls.

**Common pitfalls**
- Self-invocation (proxy bypassed), `private`/`final` methods (not intercepted).
- Checked exceptions don't roll back by default.
- Catching an exception inside the method hides it from the proxy, so it commits.
- Doing slow remote calls inside a transaction holds DB connections and locks for too long.
- Programmatic alternative when you need fine control: `TransactionTemplate`.

### Answer
- Put transactions on the **service** layer: one use case = one transaction; controllers shouldn't own them, repositories are too fine-grained.
- `@Transactional(readOnly = true)` hints the driver/ORM (Hibernate skips dirty checking; some drivers route to replicas).
- Keep transactions short: no remote HTTP calls or Kafka sends inside them (holds DB connections and locks, and the external effect can't roll back).
- Details: [[spring-transactional-internals]], [[spring-transaction-propagation]], [[spring-rollback-rules]].

### How to say it in the interview
"Spring's declarative transactions use a proxy: TransactionInterceptor asks the PlatformTransactionManager to begin or join a transaction, binds it to the thread, runs the method and commits, or rolls back if a runtime exception escapes. I put @Transactional on service methods that form one business operation and configure propagation, isolation, readOnly and rollback rules as needed. I watch for self-invocation, swallowed exceptions, checked exceptions not rolling back, and remote calls inside transactions."

### Key points
- Abstraction over transaction managers
- Declarative vs programmatic
- Service-layer boundaries
- Short transactions, no remote calls inside

### Mistakes
- Wrapping an entire batch job in one giant transaction.

### Follow-ups
- How do you make a DB update and a Kafka publish consistent? ([[outbox-pattern]])
