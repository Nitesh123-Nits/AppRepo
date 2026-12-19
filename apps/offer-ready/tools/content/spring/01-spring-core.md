title: Spring Core
blurb: IoC, dependency injection, bean lifecycle and scopes, stereotypes, proxies and AOP: the container under every Spring Boot app.
group: Spring

## What are IoC and dependency injection, and which injection style should you use?
id: spring-ioc-di
level: Easy
time: 7
tags: ioc, dependency injection, constructor injection, applicationcontext
compile: no
related: spring-bean-lifecycle, spring-applicationcontext-beanfactory

### Quick
**Inversion of Control**: the container, not your code, creates objects and wires their dependencies. **Dependency injection** is how it does it. Prefer **constructor injection**: dependencies are explicit, fields can be `final`, objects are never half-built, and tests can construct them without Spring. Field injection hides dependencies and needs reflection.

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

### Answer
- `BeanFactoryPostProcessor` works on metadata (e.g. resolving `${}` placeholders); `BeanPostProcessor` works on instances.
- Because the proxy is created in `postProcessAfterInitialization`, a `@Transactional` method called from `@PostConstruct` on `this` is **not** transactional.
- `SmartLifecycle` / `ApplicationRunner` / `@EventListener(ApplicationReadyEvent.class)` are better places for startup work that needs the full context (and proxies).
- Prototype beans: Spring doesn't call destroy callbacks.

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

### Answer
- Prototype into singleton: injected once at creation. Fix with `ObjectProvider<T>.getObject()` per use, `@Lookup` methods, or `@Scope(value = "prototype", proxyMode = TARGET_CLASS)`.
- Request-scoped beans are thread-confined by nature; singletons are not.
- Spring singleton ≠ GoF singleton: one per container, not per JVM.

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

### Answer
- Boot creates `AnnotationConfigServletWebServerApplicationContext` (servlet) or the reactive equivalent.
- Application events: `publisher.publishEvent(new OrderPlaced(id))`, `@EventListener`, `@TransactionalEventListener(phase = AFTER_COMMIT)` to react only after commit, `@Async` listeners for decoupling.
- `spring.main.lazy-initialization=true` speeds startup but moves failures to first use.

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

### Answer
- `@Configuration` classes are CGLIB-proxied (`proxyBeanMethods = true` by default) so calling one `@Bean` method from another returns the same singleton. `@Configuration(proxyBeanMethods = false)` ("lite mode") is faster to start and used throughout Boot's auto-configurations.
- `@Bean` methods in a plain `@Component` are also lite mode: inter-bean calls create new instances.
- `@RestController` = `@Controller` + `@ResponseBody`.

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

### Answer
- You can inject all implementations: `List<PaymentProvider>` or `Map<String, PaymentProvider>` keyed by bean name: a clean strategy-pattern registry.
- Custom qualifier annotations (`@Qualifier` meta-annotated) are type-safe alternatives to strings.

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

### Answer
- Historically Spring resolved setter/field cycles with "early singleton references" (three-level cache), but proxies made this fragile (the early reference might not be the final proxied bean).
- `spring.main.allow-circular-references=true` re-enables it: treat as technical debt.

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

### Answer
- Put transactions on the **service** layer: one use case = one transaction; controllers shouldn't own them, repositories are too fine-grained.
- `@Transactional(readOnly = true)` hints the driver/ORM (Hibernate skips dirty checking; some drivers route to replicas).
- Keep transactions short: no remote HTTP calls or Kafka sends inside them (holds DB connections and locks, and the external effect can't roll back).
- Details: [[spring-transactional-internals]], [[spring-transaction-propagation]], [[spring-rollback-rules]].

### Key points
- Abstraction over transaction managers
- Declarative vs programmatic
- Service-layer boundaries
- Short transactions, no remote calls inside

### Mistakes
- Wrapping an entire batch job in one giant transaction.

### Follow-ups
- How do you make a DB update and a Kafka publish consistent? ([[outbox-pattern]])
