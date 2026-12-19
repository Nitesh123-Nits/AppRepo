title: Creational Patterns
blurb: Singleton, Factory Method, Abstract Factory, Builder and Prototype: controlling how objects are created, with the problem each one solves.
group: Design Patterns

Creational patterns answer one question: **who creates an object, and how?** They hide `new` behind something that can choose the right class, guarantee a single instance, or assemble a complex object step by step. For each pattern below: the problem, the structure, Java code, where you've already seen it, and when not to use it.

## Singleton
id: singleton-pattern
level: Easy
time: 10
tags: singleton, creational, thread safe, enum singleton, double checked locking
compile: yes
related: dependency-injection-coupling, spring-bean-scopes

### Quick
Singleton guarantees **exactly one instance** of a class and gives a global access point to it. In Java the safest forms are an **enum with one constant** or the **holder idiom** (lazy and thread-safe through class loading). In Spring applications you rarely hand-write one: beans are singletons by default, managed by the container and still injectable and testable.

### Explanation
**The problem.** Some things should exist once per application: a configuration registry, a connection pool, an in-memory cache. If every class calls `new ConfigRegistry()`, you get many copies, wasted memory and inconsistent state.

**The idea.** Make the constructor `private`, keep the one instance in a `static` field, and expose `getInstance()`.

**The thread-safety trap.** A naive lazy version (`if (instance == null) instance = new X();`) breaks when two threads enter the `if` at the same time: both create an instance. Fixes:
1. **Eager initialisation**: `private static final X INSTANCE = new X();`. Simple and thread-safe (class initialisation is thread-safe), but created even if never used.
2. **Holder idiom**: a nested static class holds the instance; the JVM loads it only on first access. Lazy and thread-safe without locks.
3. **Double-checked locking**: check, lock, check again. Needs the field to be `volatile`, otherwise another thread can see a partially constructed object because of instruction reordering.
4. **Enum singleton**: `enum Registry { INSTANCE; }`. Thread-safe, and the only form that also survives serialization and reflection attacks. Joshua Bloch recommends it.

**Why it's often called an anti-pattern.** A hand-rolled singleton is global state: any class can reach it, dependencies become hidden, and unit tests can't replace it. Prefer letting a DI container create one instance and inject it.

### Structure
```mermaid
classDiagram
    class ConfigRegistry {
        -ConfigRegistry()
        +getInstance()$ ConfigRegistry
        +get(String key) String
    }
    class Client
    Client ..> ConfigRegistry : getInstance()
```

### Code
```java
enum IdGenerator {                                      // 1. enum singleton: safest form
    INSTANCE;
    private final AtomicLong next = new AtomicLong(1);
    long nextId() { return next.getAndIncrement(); }
}
final class AppConfig {                                 // 2. holder idiom: lazy, thread-safe, no locking
    private final Map<String, String> values = new ConcurrentHashMap<>();
    private AppConfig() { values.put("env", "prod"); }
    private static final class Holder { static final AppConfig INSTANCE = new AppConfig(); }
    static AppConfig getInstance() { return Holder.INSTANCE; }
    String get(String key) { return values.get(key); }
}
final class Registry {                                  // 3. double-checked locking: volatile is mandatory
    private static volatile Registry instance;
    private Registry() { }
    static Registry getInstance() {
        Registry r = instance;
        if (r == null) {
            synchronized (Registry.class) {
                r = instance;
                if (r == null) instance = r = new Registry();
            }
        }
        return r;
    }
}
```

### Real-world example
`Runtime.getRuntime()` and `Desktop.getDesktop()` in the JDK. In Spring, every `@Service` and `@Component` is a singleton-scoped bean by default: one instance per application context, injected wherever it's needed.

### When to use / when not to
- **Use** for truly application-wide, stateless or thread-safe shared resources, preferably via DI.
- **Avoid** for anything holding per-user or per-request state, and avoid hand-rolled singletons in code you want to unit-test.

### How to say it in the interview
"Singleton ensures one instance and a global access point. The tricky part is thread safety: I'd use an enum or the holder idiom, and if I used double-checked locking the field must be volatile to avoid publishing a half-constructed object. In Spring I wouldn't hand-write one: beans are singletons by default and the container injects them, which keeps them testable."

### Key points
- Private constructor + static access point
- Enum or holder idiom for thread safety
- Double-checked locking needs `volatile`
- Enum also defends against serialization and reflection
- Prefer DI-managed singletons over global state

### Mistakes
- Lazy initialisation without synchronization.
- Double-checked locking without `volatile`.
- Storing mutable request-specific state in a singleton (causes data leaking between users).

### Follow-ups
- How can serialization break a singleton? Deserializing creates a new instance; implement `readResolve()` returning the instance, or use an enum.
- Is a Spring singleton the same as GoF Singleton? No. Spring guarantees one instance **per container**, not per JVM classloader, and the class itself has a normal constructor.

## Factory Method
id: factory-method-pattern
level: Easy
time: 9
tags: factory method, creational, polymorphism, simple factory
compile: yes
related: abstract-factory-pattern, strategy-pattern

### Quick
Factory Method moves the decision **"which concrete class do I create?"** out of the code that uses the object. Callers ask a factory for a `Notification` and get an `EmailNotification` or `SmsNotification` without knowing the concrete class. Classic GoF form: a creator class declares an abstract `create()` method that subclasses override. The everyday form is a **simple factory**: one method that maps a type to an implementation.

### Explanation
**The problem.** Code like this appears in several places:

```text
if (type == EMAIL) n = new EmailNotification();
else if (type == SMS) n = new SmsNotification();
```

Every new channel means hunting down and editing every such block. The caller is coupled to every concrete class.

**The idea.** Put creation in one place behind a method that returns the interface type. The rest of the code depends only on the interface.

Two flavours you should be able to name:
- **Simple factory** (not an official GoF pattern): a static or instance method `create(type)`. Good enough for most interview problems. To keep it open for extension, register implementations in a `Map<Type, Supplier<T>>` instead of a switch.
- **GoF Factory Method**: an abstract creator with a template-style method that uses an abstract `createX()`; each subclass decides which product to create. Useful when the creator has shared logic around the creation.

### Structure
```mermaid
classDiagram
    class Notification { <<interface>> +send(String to, String msg) }
    class EmailNotification
    class SmsNotification
    class NotificationFactory { +create(Channel) Notification }
    Notification <|.. EmailNotification
    Notification <|.. SmsNotification
    NotificationFactory ..> Notification : creates
    Client ..> NotificationFactory
    Client ..> Notification
```

### Code
```java
enum Channel { EMAIL, SMS, PUSH }
interface Notification { String send(String to, String msg); }
final class EmailNotification implements Notification { public String send(String to, String m) { return "email to " + to; } }
final class SmsNotification implements Notification { public String send(String to, String m) { return "sms to " + to; } }
final class PushNotification implements Notification { public String send(String to, String m) { return "push to " + to; } }
final class NotificationFactory {                           // simple factory, open for extension via registration
    private final Map<Channel, Supplier<Notification>> registry = new EnumMap<>(Channel.class);
    NotificationFactory() {
        registry.put(Channel.EMAIL, EmailNotification::new);
        registry.put(Channel.SMS, SmsNotification::new);
        registry.put(Channel.PUSH, PushNotification::new);
    }
    Notification create(Channel c) {
        Supplier<Notification> s = registry.get(c);
        if (s == null) throw new IllegalArgumentException("unsupported channel " + c);
        return s.get();
    }
}
abstract class ReportExporter {                             // GoF factory method: subclasses pick the product
    final String export(List<String> rows) { return formatter().format(rows); }
    protected abstract Formatter formatter();
}
interface Formatter { String format(List<String> rows); }
final class CsvExporter extends ReportExporter { protected Formatter formatter() { return rows -> String.join(",", rows); } }
```

### Real-world example
`Calendar.getInstance()`, `NumberFormat.getInstance(locale)`, `List.of(...)` and `Executors.newFixedThreadPool(n)` all return an interface type and hide the concrete class. In Spring, a `FactoryBean` and `@Bean` methods are factory methods.

### When to use / when not to
- **Use** when the concrete class depends on input or configuration, or when you want callers decoupled from implementations.
- **Avoid** when there is only one implementation and no sign of more: just call the constructor.

### How to say it in the interview
"Factory Method centralises object creation so callers depend on an interface, not concrete classes. In LLD I usually use a simple factory backed by a map from type to supplier, so adding a new type is a registration rather than another branch in a switch. The GoF version uses an abstract creator method that subclasses override."

### Key points
- Hides `new` behind a method returning the interface
- Simple factory vs GoF factory method
- Map-based registry keeps it open/closed
- JDK: `Calendar.getInstance`, `Executors.newFixedThreadPool`

### Mistakes
- A giant switch inside the factory that still has to be edited for every type (acceptable, but say how you'd improve it).
- Confusing Factory Method (one product) with Abstract Factory (a family of products).

### Follow-ups
- Factory vs Builder? A factory chooses *which* class to create in one call; a builder assembles *one* complex object step by step.

## Abstract Factory
id: abstract-factory-pattern
level: Medium
time: 9
tags: abstract factory, families of objects, creational, cross platform
compile: yes
related: factory-method-pattern, bridge-pattern

### Quick
Abstract Factory creates **families of related objects** that must be used together, without naming their concrete classes. A `UiFactory` produces a `Button` and a `Checkbox`; the `DarkThemeFactory` gives dark versions of both, the `LightThemeFactory` light versions. Switching the factory switches the whole family consistently.

### Explanation
**The problem.** Some objects only make sense in matching sets: a dark button next to a light checkbox looks broken; an AWS storage client paired with a GCP queue client in the same deployment is a configuration bug. If callers create each object separately, nothing stops them mixing families.

**The idea.** Define a factory interface with one creation method per product (`createButton()`, `createCheckbox()`). Each concrete factory creates one consistent family. The client receives one factory (usually injected) and uses only the product interfaces.

**Trade-off.** Adding a new *family* is easy (one new factory class). Adding a new *product type* is hard: every factory must gain a new method.

### Structure
```mermaid
classDiagram
    class UiFactory { <<interface>> +button() Button +checkbox() Checkbox }
    class DarkFactory
    class LightFactory
    class Button { <<interface>> +render() String }
    class Checkbox { <<interface>> +render() String }
    UiFactory <|.. DarkFactory
    UiFactory <|.. LightFactory
    DarkFactory ..> DarkButton
    DarkFactory ..> DarkCheckbox
    LightFactory ..> LightButton
    LightFactory ..> LightCheckbox
    Button <|.. DarkButton
    Button <|.. LightButton
    Checkbox <|.. DarkCheckbox
    Checkbox <|.. LightCheckbox
```

### Code
```java
interface Button { String render(); }
interface Checkbox { String render(); }
interface UiFactory { Button button(); Checkbox checkbox(); }
final class DarkFactory implements UiFactory {
    public Button button() { return () -> "[dark button]"; }
    public Checkbox checkbox() { return () -> "[dark checkbox]"; }
}
final class LightFactory implements UiFactory {
    public Button button() { return () -> "[light button]"; }
    public Checkbox checkbox() { return () -> "[light checkbox]"; }
}
final class SettingsScreen {
    private final Button save; private final Checkbox notify;
    SettingsScreen(UiFactory f) { save = f.button(); notify = f.checkbox(); }   // always a matching pair
    String draw() { return save.render() + notify.render(); }
}
```

### Real-world example
`javax.xml.parsers.DocumentBuilderFactory` and `TransformerFactory` pick an implementation family at runtime. In cloud code, a `CloudProviderFactory` that returns matching storage, queue and secrets clients for AWS or Azure is the same idea.

### When to use / when not to
- **Use** when products come in families that must not be mixed (themes, cloud providers, database dialects).
- **Avoid** when there is just one product type: a factory method is enough.

### How to say it in the interview
"Abstract Factory is a factory of factories: one interface with a creation method per product, and each concrete factory produces a consistent family. The client gets one factory injected, so it can't accidentally mix, say, AWS and GCP clients. New families are easy to add; new product types require changing every factory."

### Key points
- Families of related products
- One factory per family, one method per product
- Easy new family, hard new product type
- Client depends only on interfaces

### Mistakes
- Using Abstract Factory where products are unrelated.
- Forgetting to mention the cost of adding a new product type.

### Follow-ups
- How does it relate to Factory Method? Each creation method in an abstract factory is often implemented as a factory method.

## Builder
id: builder-pattern
level: Easy
time: 9
tags: builder, immutable, telescoping constructor, fluent api, lombok
compile: yes
related: java-immutable-class

### Quick
Builder constructs a **complex object step by step** with readable, named calls (`HttpRequest.newBuilder().uri(u).timeout(t).build()`), then validates and returns an immutable object. It replaces **telescoping constructors** (many constructor overloads with long, confusing parameter lists) and avoids half-built objects that setters allow.

### Explanation
**The problem.** A `Pizza` has a size (required) and ten optional toppings and settings. Options:
- Telescoping constructors: `new Pizza(12, true, false, true, false, ...)`. Unreadable; easy to swap two booleans.
- JavaBeans setters: readable, but the object is mutable and can be used before it's fully configured; invariants can't be checked in one place.

**The idea.** A separate `Builder` collects values through fluent methods that return `this`, and `build()` checks the rules once and creates an immutable object.

**Variants.** Lombok's `@Builder` generates it. Records plus a static builder are common in modern Java. GoF also describes a "director" that runs builder steps in a fixed order; in interviews the fluent builder is what people mean.

### Structure
```mermaid
classDiagram
    class Pizza { -int size -boolean cheese -List~String~ toppings +builder(int size)$ Builder }
    class Builder { +cheese() Builder +topping(String) Builder +build() Pizza }
    Builder ..> Pizza : builds
```

### Code
```java
final class Pizza {
    private final int sizeInches; private final boolean extraCheese; private final List<String> toppings;
    private Pizza(Builder b) { sizeInches = b.sizeInches; extraCheese = b.extraCheese; toppings = List.copyOf(b.toppings); }
    static Builder builder(int sizeInches) { return new Builder(sizeInches); }
    List<String> toppings() { return toppings; }
    static final class Builder {
        private final int sizeInches; private boolean extraCheese; private final List<String> toppings = new ArrayList<>();
        private Builder(int sizeInches) { this.sizeInches = sizeInches; }      // required value up front
        Builder extraCheese() { this.extraCheese = true; return this; }
        Builder topping(String t) { toppings.add(Objects.requireNonNull(t)); return this; }
        Pizza build() {
            if (sizeInches < 8 || sizeInches > 18) throw new IllegalStateException("size must be 8-18 inches");
            if (toppings.size() > 6) throw new IllegalStateException("max 6 toppings");
            return new Pizza(this);                                          // immutable result
        }
    }
}
```

### Real-world example
`StringBuilder`, `HttpRequest.newBuilder()` (Java 11 HTTP client), `Stream.builder()`, Spring's `UriComponentsBuilder`, `ResponseEntity.ok().header(...).body(...)` and `WebClient.builder()`. Lombok `@Builder` on DTOs.

### When to use / when not to
- **Use** for objects with many optional parameters, cross-field validation, or that should be immutable.
- **Avoid** for objects with two or three required fields: a constructor or record is clearer.

### How to say it in the interview
"Builder separates constructing a complex object from its representation. Required values go in the builder's constructor, optional ones through fluent methods, and build() validates everything once and returns an immutable object. It fixes telescoping constructors and avoids the half-initialised objects you get with setters. HttpRequest and ResponseEntity are everyday examples."

### Key points
- Step-by-step construction with named methods
- Validation in `build()`, immutable result
- Fixes telescoping constructors and mutable JavaBeans
- JDK/Spring: `HttpRequest.newBuilder`, `ResponseEntity`, `UriComponentsBuilder`

### Mistakes
- A builder that returns a mutable object with setters, which loses the main benefit.
- No validation in `build()`.

### Follow-ups
- Builder vs Factory? A factory hides which class you get; a builder controls how one object is assembled.

## Prototype
id: prototype-pattern
level: Easy
time: 7
tags: prototype, clone, copy constructor, deep copy
compile: yes
related: builder-pattern

### Quick
Prototype creates new objects by **copying an existing, pre-configured instance** instead of building from scratch. Useful when construction is expensive or when you keep a registry of templates (a default `ReportConfig` that you copy and tweak). In Java, prefer **copy constructors or copy methods** over `Cloneable`, and be explicit about deep versus shallow copies.

### Explanation
**The problem.** Creating an object may need a database read, parsing a large file or many configuration steps. If you need many similar objects, repeating that work is wasteful.

**The idea.** Build one prototype, then ask it for copies. Each copy can be modified without affecting the original.

**Shallow vs deep copy.** A shallow copy duplicates the object but shares the objects it references; changing a shared list in the copy changes the original. A deep copy duplicates referenced mutable objects too. Immutable fields (`String`, records) can be shared safely.

**Why not `Cloneable`?** `Object.clone()` is a protected method, it skips constructors, it's shallow by default, it throws a checked exception, and `final` fields can't be reassigned in it. A copy constructor is clearer and type-safe.

### Structure
```mermaid
classDiagram
    class Prototype { <<interface>> +copy() Prototype }
    class ReportTemplate { -String title -List~String~ columns +copy() ReportTemplate }
    class TemplateRegistry { +get(String name) ReportTemplate }
    Prototype <|.. ReportTemplate
    TemplateRegistry o-- ReportTemplate
```

### Code
```java
final class ReportTemplate {
    private final String title; private final List<String> columns; private final Map<String, String> styles;
    ReportTemplate(String title, List<String> columns, Map<String, String> styles) {
        this.title = title; this.columns = new ArrayList<>(columns); this.styles = new HashMap<>(styles);
    }
    ReportTemplate(ReportTemplate other) { this(other.title, other.columns, other.styles); }   // deep copy of mutable parts
    ReportTemplate copy() { return new ReportTemplate(this); }
    ReportTemplate withColumn(String c) { ReportTemplate t = copy(); t.columns.add(c); return t; }
    List<String> columns() { return Collections.unmodifiableList(columns); }
}
final class TemplateRegistry {
    private final Map<String, ReportTemplate> prototypes = new ConcurrentHashMap<>();
    void register(String name, ReportTemplate t) { prototypes.put(name, t); }
    ReportTemplate get(String name) {
        ReportTemplate p = prototypes.get(name);
        if (p == null) throw new NoSuchElementException(name);
        return p.copy();                                     // callers never modify the shared prototype
    }
}
```

### Real-world example
Spring's `prototype` bean scope returns a new instance on every lookup (related idea, though Spring constructs rather than clones). Game engines copy pre-configured enemies; document editors duplicate slides from templates.

### When to use / when not to
- **Use** when creation is expensive or you need many variations of a configured template.
- **Avoid** when objects are cheap to build or immutable (immutable objects can simply be shared).

### How to say it in the interview
"Prototype creates objects by copying a configured instance. The important decision is deep versus shallow copy: mutable references must be copied or the clone and the original share state. In Java I'd use a copy constructor rather than Cloneable, which is shallow, bypasses constructors and is awkward with final fields."

### Key points
- Copy a configured instance instead of rebuilding
- Deep vs shallow copy decides correctness
- Prefer copy constructors over `Cloneable`
- Registry of prototypes for templates

### Mistakes
- Shallow-copying a list and then mutating the copy.
- Implementing `Cloneable` without overriding `clone()` correctly.

### Follow-ups
- What's the difference between Spring prototype scope and the Prototype pattern? Spring creates a fresh bean through its constructor; the pattern copies an existing object.
