title: Creational Patterns
blurb: Singleton, Factory Method, Abstract Factory, Builder and Prototype: controlling how objects are created.
group: Design Patterns

## Singleton
id: singleton-pattern
level: Easy
time: 8
tags: singleton, creational, thread safe, enum singleton
compile: yes

### Quick
Ensures a class has exactly one instance with a global access point. In Java, the safest implementations are an **enum** or the **holder-class idiom** (lazy, thread-safe via class initialisation). In Spring apps you rarely hand-write singletons: beans are singletons per container.

### When to use
Truly process-wide resources with one logical instance: configuration snapshot, a registry, a hardware/OS handle wrapper.

### When not to use
Shared mutable state (hidden global variables), anything you want to mock in tests, or when DI can provide one instance anyway.

### Real world
`Runtime.getRuntime()`, `java.awt.Desktop`, logging factories; Spring singleton beans.

### Code
```java
enum IdGenerator {                      // serialization- and reflection-safe
    INSTANCE;
    private final java.util.concurrent.atomic.AtomicLong next = new java.util.concurrent.atomic.AtomicLong();
    long nextId() { return next.incrementAndGet(); }
}

final class AppConfig {
    private AppConfig() {}
    private static final class Holder { static final AppConfig INSTANCE = new AppConfig(); }  // lazy, JVM-guaranteed thread safety
    static AppConfig get() { return Holder.INSTANCE; }
}
```

### Key points
- Enum or holder idiom; double-checked locking needs volatile
- Break-ins: reflection, serialization, cloning, multiple class loaders
- Testability cost; prefer DI

### Follow-ups
- Why does double-checked locking without `volatile` fail? ([[java-volatile]])
- How can reflection create a second instance, and how does an enum prevent it?

## Factory Method
id: factory-method-pattern
level: Easy
time: 7
tags: factory method, creational, polymorphism
compile: yes
related: abstract-factory-pattern, strategy-pattern

### Quick
Defines a method for creating an object and lets subclasses (or a registry) decide the concrete type, so client code depends only on the product interface. Commonly used as a **simple factory**: a static method or registry mapping a key to an implementation.

### When to use
The concrete type depends on input/config (payment method, notification channel, file parser) and you want one place to change when adding types.

### When not to use
Only one implementation exists and none is expected; a constructor call is clearer.

### Real world
`Calendar.getInstance()`, `NumberFormat.getInstance(locale)`, `List.of`, Spring's `FactoryBean`.

### Code
```java
interface Notifier { void send(String to, String msg); }
final class EmailNotifier implements Notifier { public void send(String to, String m) { System.out.println("email " + to); } }
final class SmsNotifier implements Notifier { public void send(String to, String m) { System.out.println("sms " + to); } }

final class NotifierFactory {
    private final Map<String, Supplier<Notifier>> registry = Map.of(
        "EMAIL", EmailNotifier::new,
        "SMS", SmsNotifier::new);
    Notifier create(String channel) {
        Supplier<Notifier> s = registry.get(channel);
        if (s == null) throw new IllegalArgumentException("unknown channel " + channel);
        return s.get();
    }
}
```

### Key points
- Decouples creation from use
- Registry beats a growing switch (OCP)
- Clear error for unknown types

### Follow-ups
- Factory vs Strategy: one decides *what to create*, the other *how to behave*; they often appear together.

## Abstract Factory
id: abstract-factory-pattern
level: Medium
time: 7
tags: abstract factory, families of objects, creational
compile: yes
related: factory-method-pattern

### Quick
Provides an interface for creating **families of related objects** that must be used together, without naming their concrete classes. Swapping the factory swaps the whole family consistently.

### When to use
Products come in coordinated variants: UI themes (button + checkbox), cloud providers (storage + queue clients), database dialect components.

### When not to use
Products vary independently; adding a new product *type* requires changing every factory (the pattern's main cost).

### Real world
`javax.xml.parsers.DocumentBuilderFactory`, JDBC drivers (connection, statement families), cloud SDK abstractions.

### Code
```java
interface BlobStore { void put(String key, byte[] data); }
interface MessageQueue { void publish(String topic, String msg); }
interface CloudFactory { BlobStore blobStore(); MessageQueue queue(); }

final class AwsFactory implements CloudFactory {
    public BlobStore blobStore() { return (k, d) -> System.out.println("S3 put " + k); }
    public MessageQueue queue() { return (t, m) -> System.out.println("SQS publish " + t); }
}
final class LocalFactory implements CloudFactory {
    private final Map<String, byte[]> files = new HashMap<>();
    public BlobStore blobStore() { return files::put; }
    public MessageQueue queue() { return (t, m) -> System.out.println("local " + t + ": " + m); }
}
```

### Key points
- Families that must match
- Swap the whole family at once
- Adding a product type touches all factories

### Follow-ups
- How does Spring profiles + `@Configuration` classes play the role of an abstract factory?

## Builder
id: builder-pattern
level: Easy
time: 7
tags: builder, immutable, telescoping constructor, fluent api
compile: yes
related: java-immutable-class

### Quick
Builds complex objects step by step with a fluent API, avoiding telescoping constructors and invalid half-built objects. `build()` validates and returns an immutable instance.

### When to use
Many optional parameters, validation across fields, immutable results (HTTP requests, configs, DTOs in tests).

### When not to use
Two or three required fields: a constructor or record is simpler. Records + static factories cover many cases.

### Real world
`StringBuilder`, `HttpRequest.newBuilder()`, `Stream.builder()`, Lombok `@Builder`, Spring `UriComponentsBuilder`.

### Code
```java
final class HttpCall {
    private final String url, method; private final Duration timeout; private final Map<String, String> headers;
    private HttpCall(Builder b) { url = b.url; method = b.method; timeout = b.timeout; headers = Map.copyOf(b.headers); }
    static Builder to(String url) { return new Builder(url); }
    static final class Builder {
        private final String url; private String method = "GET"; private Duration timeout = Duration.ofSeconds(2);
        private final Map<String, String> headers = new HashMap<>();
        private Builder(String url) { this.url = Objects.requireNonNull(url); }
        Builder method(String m) { this.method = m; return this; }
        Builder timeout(Duration t) { this.timeout = t; return this; }
        Builder header(String k, String v) { headers.put(k, v); return this; }
        HttpCall build() {
            if (timeout.isNegative() || timeout.isZero()) throw new IllegalStateException("timeout must be positive");
            return new HttpCall(this);
        }
    }
}
```

### Key points
- Fluent, readable construction
- Validation in build()
- Immutable result

### Follow-ups
- How does a step builder force required fields at compile time? (Interfaces per step.)

## Prototype
id: prototype-pattern
level: Easy
time: 5
tags: prototype, clone, copy constructor
compile: yes

### Quick
Creates new objects by copying an existing, pre-configured instance, useful when construction is expensive or configuration-heavy. In Java prefer **copy constructors or copy methods** over `Cloneable` (shallow copies, checked exception, broken design).

### When to use
Templates (a document or game unit configured once and stamped out), caching prototypes loaded from config, undo snapshots.

### When not to use
Objects are cheap to build, or deep graphs make correct copying hard.

### Real world
Spring prototype-scoped beans (a different idea: new instance per lookup), `ArrayList` copy constructor, `Object.clone` on arrays.

### Code
```java
final class ReportTemplate {
    private final String title; private final List<String> sections;
    ReportTemplate(String title, List<String> sections) { this.title = title; this.sections = new ArrayList<>(sections); }
    ReportTemplate copy() { return new ReportTemplate(title, sections); }          // deep enough: new list
    ReportTemplate withSection(String s) { ReportTemplate c = copy(); c.sections.add(s); return c; }
}
```

### Key points
- Copy instead of construct
- Shallow vs deep copy
- Avoid Cloneable

### Follow-ups
- What's wrong with `Cloneable`? (No `clone` method in the interface, shallow by default, bypasses constructors.)
