---
id: patterns-overview
title: Design Patterns — Map of the Territory
summary: What patterns are, the three GoF categories, the 23 patterns in one table, and how they show up in the JDK and Spring.
---
A **design pattern** is a named, reusable solution to a recurring design problem in a context. Patterns give you a vocabulary ("use a Strategy here") and a set of proven trade-offs. They are not code to copy — they're shapes to recognise.

## The three categories (Gang of Four)

| Category | Concern | Patterns |
|---|---|---|
| **Creational** | How objects are created | Singleton, Factory Method, Abstract Factory, Builder, Prototype |
| **Structural** | How objects are composed into larger structures | Adapter, Bridge, Composite, Decorator, Facade, Flyweight, Proxy |
| **Behavioral** | How objects interact and distribute responsibility | Chain of Responsibility, Command, Interpreter, Iterator, Mediator, Memento, Observer, State, Strategy, Template Method, Visitor |

## All 23 in one line each

| Pattern | One-line intent | Spot it in Java/Spring |
|---|---|---|
| [[singleton]] | Exactly one instance, global access | Spring singleton-scoped beans, `Runtime.getRuntime()` |
| [[factory-method]] | Let subclasses/a method decide which class to instantiate | `List.of()`, `Calendar.getInstance()`, Spring `FactoryBean` |
| [[abstract-factory]] | Create families of related objects without naming concrete classes | `DocumentBuilderFactory`, UI toolkits |
| [[builder]] | Construct complex objects step by step | `StringBuilder`, `HttpRequest.newBuilder()`, Lombok `@Builder` |
| [[prototype]] | Create objects by copying an existing instance | `clone()`, Spring prototype scope (different meaning) |
| [[adapter]] | Convert one interface into another clients expect | `Arrays.asList`, `InputStreamReader`, Spring MVC `HandlerAdapter` |
| [[bridge]] | Separate abstraction from implementation so both vary | JDBC API ↔ drivers, SLF4J ↔ Logback |
| [[composite]] | Treat individual objects and groups uniformly (trees) | AWT/Swing containers, file systems, org charts |
| [[decorator]] | Add responsibilities dynamically by wrapping | `BufferedInputStream`, `Collections.synchronizedList` |
| [[facade]] | Simple interface over a complex subsystem | `JdbcTemplate`, SLF4J API |
| [[flyweight]] | Share fine-grained objects to save memory | `Integer.valueOf` cache, `String` pool |
| [[proxy]] | Placeholder controlling access to another object | Spring AOP proxies (`@Transactional`), Hibernate lazy loading |
| [[chain-of-responsibility]] | Pass a request along a chain of handlers | Servlet filters, Spring Security filter chain |
| [[command]] | Encapsulate a request as an object | `Runnable`, undo stacks, job queues |
| [[interpreter]] | Grammar + interpreter for a simple language | Spring SpEL, regex engines |
| [[iterator]] | Traverse a collection without exposing internals | `Iterator`, `Spliterator`, streams |
| [[mediator]] | Centralise complex communication between objects | Chat room, air-traffic control, Spring `ApplicationEventPublisher` (loosely) |
| [[memento]] | Capture and restore state without breaking encapsulation | Undo, editor snapshots |
| [[observer]] | Notify dependents on state change | Listeners, Spring `@EventListener`, Reactive streams |
| [[state]] | Object changes behaviour when its state changes | Vending machine, order lifecycle, TCP connection |
| [[strategy]] | Interchangeable algorithms behind one interface | `Comparator`, Spring `Resource` loaders, pricing rules |
| [[template-method]] | Algorithm skeleton in a base class, steps in subclasses | `AbstractList`, `JdbcTemplate` callbacks, `HttpServlet.service()` |
| [[visitor]] | Add operations to an object structure without changing its classes | `FileVisitor`, compilers' AST visitors |

Plus modern patterns you'll be asked about (DI, Repository, Null Object, Specification, Object Pool) in [[modern-patterns]].

## How to study them

1. Learn the **problem** first — the pain the pattern removes.
2. Draw the **structure** (roles: Context, Strategy, ConcreteStrategy…).
3. Write a **small, realistic** Java example (payments, notifications, parking — not `Animal`/`Dog`).
4. Know **when not to use it** and its **trade-offs**.
5. Know where it appears in the **JDK and Spring** — interviewers love that.
6. Use [[pattern-picker]] to map problems → patterns, and [[answering-pattern-questions]] for the answer format.

> [!WARN] Pattern-itis is a real failure mode: wrapping a 10-line problem in five classes. Use a pattern when there's a variation point or a real force it resolves, and say what it costs (more indirection, more classes).
