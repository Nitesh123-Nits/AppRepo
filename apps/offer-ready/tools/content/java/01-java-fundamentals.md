title: Java Fundamentals
blurb: The language mechanics behind most "explain this" questions: JVM pipeline, memory semantics, Strings, equality, exceptions, generics and modern types.
group: Core Java

<!-- roadmap:start -->
### Java roadmap
Work down the core path in order. Finish the **must know** topics on the left of each step before moving on; the **go deeper** topics on the right are what separates a good answer from a senior one. Tap the roadmap to enlarge it.

![Java roadmap: core path down the middle, must-know topics on the left, go-deeper topics on the right](illus:roadmap-java)

1. **Language basics** · [[java-fundamentals|Java Fundamentals]]: JDK, JRE, JVM, Primitives & wrappers, String immutability, equals & hashCode. *Go deeper:* Generics & erasure, Records & sealed types.
2. **OOP & exceptions** · [[java-fundamentals|Java Fundamentals]]: Interfaces vs abstract, Composition, Checked vs unchecked. *Go deeper:* static & final, Inner classes.
3. **Collections** · [[collections|Collections Framework]]: List, Set, Map, HashMap internals, ArrayList vs LinkedList. *Go deeper:* ConcurrentHashMap, TreeMap & ordering, Fail-fast iterators.
4. **Java 8+** · [[java8-features|Java 8+ Features]]: Lambdas, Stream API, Optional, Collectors. *Go deeper:* Parallel streams, CompletableFuture.
5. **Concurrency** · [[concurrency|Multithreading and Concurrency]]: Thread lifecycle, synchronized & volatile, ExecutorService, Thread pools. *Go deeper:* Locks & atomics, Java memory model, Virtual threads.
6. **JVM internals** · [[jvm-internals|JVM Internals]]: Memory areas, Garbage collection, Class loading. *Go deeper:* GC tuning, JIT compiler, Heap & thread dumps.
<!-- roadmap:end -->

## What are the JDK, JRE and JVM, and how does Java code run?
id: java-jdk-jre-jvm
level: Easy
time: 6
tags: jdk, jre, jvm, bytecode, compilation, jit
related: jvm-architecture-class-loading, jit-escape-analysis

### Quick
The **JDK** is the development kit (compiler `javac`, tools like `jcmd`, `jfr`, plus a runtime). The **JRE** is the runtime (JVM + class libraries); since Java 11 it's no longer shipped separately. The **JVM** loads `.class` bytecode, verifies it, interprets it and JIT-compiles hot code to native machine code.

### Explanation
Think of Java as a two-step journey. You write human-readable `.java` files; the **compiler** (`javac`, part of the JDK) turns them into **bytecode**: compact instructions for an imaginary machine. That imaginary machine is the **JVM**. Every operating system has its own JVM implementation, so the same bytecode runs on Windows, Linux or a Mac: that's "write once, run anywhere".

- **JDK (Java Development Kit)**: what developers install. It contains the compiler, debugging and profiling tools (`jcmd`, `jstack`, `jfr`, `jconsole`) and a runtime to run programs.
- **JRE (Java Runtime Environment)**: what you need only to *run* Java: the JVM plus the standard libraries (`java.util`, `java.net`…). Since Java 11, Oracle no longer ships a separate JRE; you either use the full JDK or build a trimmed runtime with `jlink`.
- **JVM (Java Virtual Machine)**: the engine that loads classes, checks the bytecode is safe (verification), runs it, manages memory with the garbage collector, and handles threads.

**How the JVM makes bytecode fast.** It starts by *interpreting* bytecode instruction by instruction, which starts quickly but runs slowly. While running, it counts which methods are called often ("hot"). The **JIT (just-in-time) compiler** then compiles those hot methods into real machine code, using what it observed (which branches are taken, which types appear) to optimise aggressively: inlining small methods, removing unnecessary allocations. This is why a Java service is slower for the first minute after startup ("warm-up") and then becomes very fast.

**Example.** A Spring Boot service deployed to Kubernetes: the container image contains a JRE-like runtime (often built with `jlink` or a slim JDK base image), the JVM loads your jar's classes on demand, and after a few thousand requests the JIT has compiled the controller and service methods to native code.

### Answer
1. `javac` compiles `.java` source to platform-independent **bytecode** (`.class`).
2. The JVM's **class loaders** load classes lazily on first use; the **verifier** checks bytecode safety.
3. The **interpreter** starts executing immediately; the **JIT** (C1 then C2 in tiered compilation) compiles hot methods using runtime profiles (inlining, escape analysis).
4. The **garbage collector** manages heap memory.

"Write once, run anywhere" comes from bytecode + a JVM per platform. Since Java 9 you can build trimmed runtimes with `jlink`, and GraalVM `native-image` compiles ahead of time (fast startup, no JIT warm-up, closed-world limits on reflection).

### How to say it in the interview
"The JDK is the developer kit with the compiler and tools; the JRE is just the runtime, the JVM plus the standard library; and the JVM is the engine that runs bytecode. javac compiles source to platform-independent bytecode; the JVM loads and verifies classes, interprets them at first, and the JIT compiler turns hot methods into optimised native code using runtime profiling. That's why Java is portable, and also why services need a short warm-up after startup."

### Key points
- JDK ⊃ JRE ⊃ JVM (conceptually)
- Bytecode → class loading → verification → interpreter + JIT
- Tiered compilation uses runtime profiling
- AOT/native image trade-offs

### Mistakes
- Saying Java is "interpreted" only, or "compiled to machine code" only: it's both.

### Follow-ups
- Why can a Java service be slow right after startup? (JIT warm-up, class loading, cold caches.)
- What does `jlink` or CDS (class data sharing) improve?

## Primitives vs references, and is Java pass-by-value?
id: java-pass-by-value
level: Easy
time: 6
tags: primitives, references, pass by value, autoboxing, integer cache
related: java-string-pool, java-equals-hashcode

### Quick
Java is **always pass-by-value**. For objects, the value passed is a copy of the reference, so a method can mutate the object but cannot make the caller's variable point elsewhere. Primitives hold values directly; wrappers are objects with autoboxing, caching (`-128..127`) and null risks.

### Explanation
A variable in Java holds one of two things:
- a **primitive value** (`int`, `long`, `double`, `boolean`, `char`, `byte`, `short`, `float`): the number itself, or
- a **reference**: an address-like pointer to an object living on the heap.

When you call a method, Java **copies the variable's value** into the parameter. For a primitive, that's a copy of the number, so the method can't change the caller's variable. For an object, it's a copy of the *reference*: both the caller and the method now point at the **same object**.

That's why two things behave differently:
- **Mutating the object** (calling `list.add("x")`) is visible to the caller, because both references point to the same list.
- **Reassigning the parameter** (`list = new ArrayList<>()`) only changes the method's local copy of the reference; the caller still points at the original list.

An analogy: you give a friend a photocopy of your house address. They can go to your house and repaint the door (mutation, you'll see it), but if they cross out the address on their copy and write a new one (reassignment), your house hasn't moved.

**Wrapper types.** `Integer`, `Long` and friends are objects that wrap primitives so they can live in collections. Java converts automatically (autoboxing/unboxing), which hides two traps: comparing wrappers with `==` compares references (it works for small cached values -128..127 and fails for bigger ones), and unboxing a `null` (`int x = map.get(key);` when the key is missing) throws `NullPointerException`.

### Answer
```java
void reassign(List<String> l) { l = new ArrayList<>(); }   // caller unaffected
void mutate(List<String> l)   { l.add("x"); }               // caller sees "x"
```
- 8 primitives: `byte, short, int, long, float, double, char, boolean`; stored in the stack frame or inline in the object.
- **Autoboxing pitfalls**: `Integer a = 127, b = 127; a == b` is true (cached), with 128 it's false; unboxing a `null` throws `NullPointerException`; boxing in hot loops allocates.
- Use `long` for money in minor units or `BigDecimal`; never `double` for currency.

### How to say it in the interview
"Java is always pass-by-value. For primitives the value is copied; for objects, the reference is copied, so the method and caller point to the same object. That means a method can mutate the object and the caller sees it, but reassigning the parameter has no effect outside. I also watch out for autoboxing: == on Integer compares references, and unboxing a null throws a NullPointerException."

### Key points
- Copy of the reference is passed
- Mutation visible, reassignment not
- Integer cache and `==` vs `equals`
- Unboxing null → NPE

### Mistakes
- Saying "objects are passed by reference".

### Follow-ups
- Why does `Map<String,Integer>.get(k) + 1` sometimes throw NPE?
- How would you write a swap method in Java? (You can't for caller variables; swap array elements or return a pair.)

## How do String immutability and the String pool work? StringBuilder vs StringBuffer?
id: java-string-pool
level: Easy
time: 8
tags: string, string pool, immutability, intern, stringbuilder, stringbuffer
related: java-immutable-class, java-pass-by-value

### Quick
`String` is immutable and final, so instances can be shared, cached (hash), used safely as map keys and across threads. Literals are interned in the **string pool** (on the heap since Java 7). Use `StringBuilder` for building strings in a single thread; `StringBuffer` is its synchronized legacy twin and is rarely needed.

### Explanation
A `String` in Java can never change after it's created: methods like `toUpperCase()` or `concat()` return a **new** String. This **immutability** is a deliberate design choice:
- **Safety**: strings are used for file paths, URLs, class names and SQL. If a string could change after a security check, an attacker could swap the value between the check and the use.
- **Thread safety**: an immutable object can be shared between threads without locks.
- **Caching the hash code**: `String` computes its hash once and stores it, making it a fast `HashMap` key.
- **Sharing**: because nobody can modify a string, the JVM can safely give the same object to everyone who needs the same text.

That last point is the **String pool**: a JVM-managed table of unique string values. Every string literal in your code (`"hello"`) is stored there once, so `String a = "hello"; String b = "hello";` makes `a` and `b` point to the same object. `new String("hello")` deliberately creates a separate object on the heap; calling `.intern()` returns the pooled copy.

**Building strings.** Because each change creates a new String, joining strings in a loop with `+=` copies the whole text every iteration: for 10,000 pieces that's around 50 million character copies (quadratic). `StringBuilder` keeps one growable buffer and appends in place. `StringBuffer` is the same but with every method `synchronized`, a leftover from early Java; you almost never need it because a builder is usually used by one thread.

**Example.** Building a CSV export of 100,000 rows: use one `StringBuilder` (or better, stream rows directly to the response). Comparing a request header to `"application/json"`: use `equals`, never `==`.

### Answer
- `String a = "hi"; String b = "hi";` → same pooled object; `new String("hi")` creates a new heap object (`intern()` returns the pooled one).
- Why immutable: security (class names, file paths, credentials can't change after checks), thread safety, hash caching, pool sharing.
- Since Java 9, **compact strings** store Latin-1 text in a `byte[]` (1 byte/char).
- `+` in a single expression is compiled efficiently (`invokedynamic` string concat since Java 9); `+=` inside a loop creates a new string each iteration → `O(n²)`.
- Passwords: prefer `char[]` so they can be wiped (strings linger until GC and may appear in heap dumps).

### How to say it in the interview
"String is immutable for security, thread safety, hash caching and so the JVM can share instances through the string pool, where literals are interned. Because every modification creates a new object, I use StringBuilder to build strings in loops; StringBuffer is just the synchronized legacy version and is rarely needed. And I always compare strings with equals, not ==."

### Key points
- Immutability reasons: security, thread safety, hash caching, pooling
- Literals pooled, `new String` not
- StringBuilder (unsynchronized) vs StringBuffer (synchronized)
- Loop concatenation cost

### Mistakes
- Comparing strings with `==`.
- Calling `intern()` on unbounded user input (pool growth, contention).

### Follow-ups
- How many objects does `new String("a")` create? (Up to two: the pooled literal, if not already present, and the new object.)

## What is the contract between equals() and hashCode()?
id: java-equals-hashcode
level: Medium
time: 8
tags: equals, hashcode, object class, contract, records
related: hashmap-internals, java-records

### Quick
Equal objects **must** have equal hash codes; unequal objects may collide. `equals` must be reflexive, symmetric, transitive, consistent and return false for null. Override both together, base them on the same immutable fields, or a `HashMap`/`HashSet` will lose your objects.

### Explanation
`equals()` answers "do these two objects represent the same thing?"; `hashCode()` returns an `int` used to place the object into a bucket in hash-based collections (`HashMap`, `HashSet`). By default, both come from `Object` and are based on **identity**: two different objects are never equal, even with identical fields.

Hash collections work in two steps: first `hashCode()` picks the bucket, then `equals()` compares against the entries in that bucket. So the rule is simple: **if two objects are equal, they must return the same hash code**. Otherwise they land in different buckets and `equals()` never gets a chance to compare them.

**What goes wrong if you override only `equals`:**
1. You put `new Money(100, "INR")` into a `HashSet`.
2. Later you check `set.contains(new Money(100, "INR"))`.
3. The new object has a different identity-based hash code, so the set looks in the wrong bucket and answers `false`, even though `equals` would say they're equal.

**The `equals` contract** (five properties): reflexive (`x.equals(x)`), symmetric (`x.equals(y)` ⇔ `y.equals(x)`), transitive, consistent (same answer while fields don't change) and `x.equals(null)` is false.

**Practical rules**
- Use the **same fields** in both methods; `Objects.hash(...)` and `Objects.equals(...)` make it easy.
- Prefer **immutable** fields. If a field used in `hashCode` changes after the object is in a `HashMap`, the entry becomes unreachable (it sits in the bucket for the old hash).
- **Records** generate correct `equals`/`hashCode` from their components automatically, a big reason to use them for value objects and DTOs.
- **JPA entities** are special: the database id is null before saving, so base equality on a natural business key, or on the id with a constant `hashCode`.

### Answer
```java
public final class Money {
    private final long cents; private final String currency;
    public Money(long cents, String currency) { this.cents = cents; this.currency = currency; }
    @Override public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof Money m)) return false;
        return cents == m.cents && currency.equals(m.currency);
    }
    @Override public int hashCode() { return Objects.hash(cents, currency); }
}
```
- Break the contract (override `equals` only) → two equal keys land in different buckets: `set.contains(x)` returns false.
- Mutating a field used in `hashCode` after insertion strands the entry in the wrong bucket.
- Other `Object` methods to know: `toString`, `getClass`, `clone` (prefer copy constructors), `finalize` (deprecated, use `Cleaner`/try-with-resources), `wait/notify/notifyAll`.
- **Records** generate a correct `equals`/`hashCode` from components.

### How to say it in the interview
"equals defines logical equality and hashCode decides the bucket in hash-based collections, so equal objects must have equal hash codes; the reverse isn't required. If I override equals without hashCode, a HashSet or HashMap won't find my objects. I base both on the same immutable fields, use Objects.hash, and for value types I prefer records, which generate both correctly."

### Key points
- Equal ⇒ same hashCode, not the reverse
- Five properties of equals
- Same fields in both; prefer immutable fields
- `instanceof` vs `getClass()` trade-off with inheritance

### Mistakes
- Using `getClass() != o.getClass()` vs `instanceof` without knowing the trade-off: `instanceof` allows subclasses but risks symmetry violations.
- Including mutable or lazily-loaded fields (JPA entities: base equality on the ID carefully, or a business key).

### Follow-ups
- How should a JPA entity implement equals/hashCode? (Business key, or ID with a constant hashCode, never the generated ID alone before persist.)

## Checked vs unchecked exceptions, and how do you handle errors well?
id: java-exceptions
level: Medium
time: 8
tags: exceptions, checked, unchecked, try-with-resources, error handling
related: spring-exception-handling

### Quick
Checked exceptions (`IOException`) must be declared or caught: for recoverable conditions the caller can act on. Unchecked (`RuntimeException`) signal programming errors or conditions callers usually can't fix. `Error` (`OutOfMemoryError`) shouldn't be caught. Use try-with-resources, wrap with context, never swallow.

### Explanation
An **exception** is Java's way of signalling that something went wrong, jumping out of the normal flow until some code catches it. The class hierarchy has three important branches:

- **Checked exceptions** (subclasses of `Exception` but not `RuntimeException`, e.g. `IOException`, `SQLException`): the compiler forces you to either catch them or declare `throws`. They're meant for situations a caller can reasonably recover from ("the file isn't there, ask the user for another").
- **Unchecked exceptions** (`RuntimeException` and subclasses, e.g. `NullPointerException`, `IllegalArgumentException`, `IllegalStateException`): no compiler enforcement. They usually indicate bugs or conditions the immediate caller can't fix.
- **Errors** (`OutOfMemoryError`, `StackOverflowError`): serious JVM problems; applications shouldn't catch them.

**How good backend code handles errors**
1. **Throw meaningful domain exceptions** (`OrderNotFoundException`, `InsufficientBalanceException`), usually unchecked, with a clear message containing the ids involved.
2. **Wrap and keep the cause** when translating low-level errors: `throw new PaymentFailedException("payment " + id, e);`. Losing the cause hides the real stack trace.
3. **Handle at the boundary**: in Spring, a `@RestControllerAdvice` maps exceptions to HTTP responses (404, 409, 422…) in one place, instead of try/catch in every controller.
4. **Release resources with try-with-resources**: anything `AutoCloseable` (streams, connections) is closed automatically, even when an exception is thrown; if closing also fails, that exception is attached as "suppressed" rather than lost.
5. **Log once**, where the exception is handled, not at every layer it passes through.

**Example.** A repository call throws Spring's `DataIntegrityViolationException` for a duplicate email; the service translates it into `EmailAlreadyRegisteredException`; the controller advice returns `409 Conflict` with an error code. The client gets a clear answer and the logs contain one stack trace with the original cause.

### Answer
- Hierarchy: `Throwable` → `Exception` (checked, except `RuntimeException` subtree) and `Error`.
- **Modern practice** (and Spring's choice): mostly unchecked domain exceptions, translated at boundaries (`@ControllerAdvice` maps them to HTTP responses).
- **try-with-resources** closes `AutoCloseable` resources in reverse order and records close failures as *suppressed* exceptions.
- Wrap and preserve the cause: `throw new OrderFailedException("order " + id, e);`
- `finally` runs even after `return` (a `return` inside `finally` overrides the earlier one: don't do it).
- Don't use exceptions for control flow in hot paths: stack-trace capture is expensive.

### How to say it in the interview
"Checked exceptions are for recoverable conditions the caller is forced to handle; unchecked ones signal bugs or conditions callers can't fix, and Errors like OutOfMemoryError shouldn't be caught. In Spring services I use unchecked domain exceptions, wrap lower-level exceptions while keeping the cause, translate them to HTTP responses in a global @RestControllerAdvice, use try-with-resources for cleanup, and log each failure once."

### Key points
- Checked = recoverable and part of the API contract
- Translate at layer boundaries, keep the cause
- try-with-resources and suppressed exceptions
- Never catch Throwable/Error casually

### Mistakes
- `catch (Exception e) {}` or logging and rethrowing at every layer (duplicate log lines).
- Losing the original exception by not passing it as the cause.

### Follow-ups
- Why did Java 8 lambdas make checked exceptions awkward? (Functional interfaces don't declare them.)

## Generics: type erasure, wildcards and PECS
id: java-generics
level: Medium
time: 10
tags: generics, type erasure, wildcards, pecs, bounded types
compile: yes
related: java-collections-hierarchy

### Quick
Generics give compile-time type safety; at runtime types are **erased** to their bounds (so no `new T()`, no `List<String>.class`). Use `? extends T` when you only **read** (producer) and `? super T` when you only **write** (consumer): PECS.

### Explanation
**Generics** let you write code that works with many types while the compiler still checks types for you. Before generics, a `List` held `Object`s: you could add a `String` and an `Integer` to the same list and only discover the mistake at runtime with a `ClassCastException`. With `List<String>`, the compiler rejects `list.add(42)`.

**Type erasure.** Generics exist only at compile time. The compiler checks types, inserts casts where needed, and then **erases** the type parameters: at runtime a `List<String>` and a `List<Integer>` are both just `List`. Consequences:
- You can't write `new T()` or `new T[10]` (the runtime doesn't know `T`).
- You can't check `obj instanceof List<String>`.
- Two methods `process(List<String>)` and `process(List<Integer>)` clash, since after erasure they have the same signature.
- Frameworks that need the type at runtime (Jackson, Spring) ask you to pass a `Class<T>` or a type token like `new TypeReference<List<Order>>() {}`.

**Why `List<Integer>` isn't a `List<Number>`.** If it were, you could pass a `List<Integer>` to a method expecting `List<Number>` and that method could add a `Double` to it, corrupting the list. So generics are **invariant**. Wildcards give flexibility safely:
- `List<? extends Number>`: "a list of *some* subtype of Number". You can **read** Numbers from it, but can't add (the compiler doesn't know which subtype). This is a **producer**.
- `List<? super Integer>`: "a list of Integer or a supertype". You can **add** Integers, but reading gives only `Object`. This is a **consumer**.

**PECS** ("Producer Extends, Consumer Super") is the memory aid. `Collections.copy(List<? super T> dest, List<? extends T> src)` is the classic example: read from the source, write to the destination.

### Answer
```java
class Util {
    static double sum(Collection<? extends Number> nums) {        // producer: read Numbers
        double s = 0; for (Number n : nums) s += n.doubleValue(); return s;
    }
    static void fill(List<? super Integer> out, int n) {          // consumer: write Integers
        for (int i = 0; i < n; i++) out.add(i);
    }
    static <T extends Comparable<? super T>> T max(List<T> xs) {  // bounded type parameter
        T best = xs.get(0);
        for (T x : xs) if (x.compareTo(best) > 0) best = x;
        return best;
    }
}
```
- Erasure consequences: overloads that differ only by generic type clash; `instanceof List<String>` is illegal; raw types bypass checks (heap pollution).
- Generics are invariant: `List<Integer>` is not a `List<Number>`; arrays are covariant (and throw `ArrayStoreException` at runtime).
- To keep a type at runtime, pass a `Class<T>` token or use a super-type token (Jackson's `TypeReference`).

### How to say it in the interview
"Generics give compile-time type safety and are erased at runtime, which is why you can't do new T() or instanceof with generic types and why frameworks need type tokens. Generics are invariant, so List<Integer> isn't a List<Number>; wildcards add flexibility. I follow PECS: ? extends T when a parameter only produces values I read, ? super T when it only consumes values I write."

### Key points
- Compile-time safety, runtime erasure
- PECS rule with an example
- Invariance vs array covariance
- Type tokens to recover types

### Mistakes
- Using raw types; mixing `List<Object>` with `List<?>`.

### Follow-ups
- Why is `Comparable<? super T>` used in `Collections.sort`'s signature?

## Enums, records and sealed classes: when do you use each?
id: java-records
level: Medium
time: 8
tags: enums, records, sealed classes, pattern matching, java 17, java 21
compile: yes
related: java-equals-hashcode, java-immutable-class

### Quick
**Enums** model a fixed set of instances (with fields and behaviour; also the safest singleton). **Records** are transparent immutable data carriers with generated constructor, accessors, `equals`, `hashCode`, `toString`. **Sealed** types restrict which classes may implement them, enabling exhaustive `switch` pattern matching (Java 21).

### Explanation
These three features let you model data precisely and let the compiler enforce your intentions.

**Enums** represent a **fixed set of named values**: `OrderStatus { CREATED, PAID, SHIPPED }`. Each constant is a single object (a built-in singleton), so you can compare with `==`. Enums can have fields, constructors and methods, and even per-constant behaviour, which makes them great for small state machines ("which statuses can follow PAID?"). Use `EnumMap`/`EnumSet` for very fast maps and sets keyed by enums. Persist them by name (`@Enumerated(EnumType.STRING)`), never by ordinal, or reordering the constants corrupts data.

**Records** (Java 16) are **concise, immutable data carriers**. `record Money(long amount, String currency) {}` generates private final fields, a constructor, accessors (`amount()`), `equals`, `hashCode` and `toString`. You can add a **compact constructor** to validate (`if (amount < 0) throw …`) and extra methods. Records are perfect for DTOs, API request/response bodies, value objects and keys in maps. They can't extend other classes (they implicitly extend `Record`) and aren't suitable as JPA entities (entities need mutability and a no-arg constructor).

**Sealed classes/interfaces** (Java 17) say **exactly which classes may implement or extend a type**: `sealed interface PaymentResult permits Success, Declined, Pending {}`. The compiler then knows the complete list, so a `switch` over a `PaymentResult` with pattern matching can be checked for exhaustiveness: if someone adds a new result type, every switch that forgot it fails to compile. That's the Java way to express "one of these variants", similar to algebraic data types in functional languages.

**How they work together.** A common modern pattern: a sealed interface for a result type, records for each variant, and a switch with pattern matching to handle them:
`switch (result) { case Success s -> …; case Declined d -> …; case Pending p -> …; }` with no `default` needed.

### Answer
```java
sealed interface PaymentResult permits Approved, Declined, Pending {}
record Approved(String txnId, long amountCents) implements PaymentResult {}
record Declined(String reason) implements PaymentResult {}
record Pending(String retryAfter) implements PaymentResult {}

class Handler {
    static String describe(PaymentResult r) {
        return switch (r) {                         // exhaustive: no default needed
            case Approved a -> "ok " + a.txnId();
            case Declined d -> "declined: " + d.reason();
            case Pending p -> "retry after " + p.retryAfter();
        };
    }
}
```
- Records: fields are final, shallowly immutable (a `List` component can still be mutated: copy with `List.copyOf` in a compact constructor); great for DTOs, events and map keys. Not suitable for JPA entities (need no-arg constructor, mutability, proxies).
- Enums: `EnumMap`/`EnumSet` are compact and fast; enum switch; strategy per constant.
- Sealed + records = algebraic data types: the compiler tells you when a new case isn't handled.

### How to say it in the interview
"I use enums for fixed sets of values, often with behaviour, and persist them by name. Records are immutable data carriers that generate constructors, accessors, equals, hashCode and toString, so they're my default for DTOs and value objects, with validation in a compact constructor. Sealed types restrict which classes can implement an interface, which lets the compiler check that a switch over all variants is exhaustive; combined with records and pattern matching it models 'one of these outcomes' cleanly."

### Key points
- Records = immutable data, generated members
- Sealed hierarchies + pattern matching = exhaustive handling
- Enums for fixed sets and singletons
- Records are poor JPA entities

### Mistakes
- Assuming record components are deeply immutable.

### Follow-ups
- How do you validate input in a record? (Compact canonical constructor.)

## How do you design an immutable class?
id: java-immutable-class
level: Easy
time: 6
tags: immutability, final, defensive copy, thread safety
compile: yes
related: java-string-pool, java-records

### Quick
Make the class `final`, fields `private final`, no setters, initialise everything in the constructor, defensively copy mutable inputs and outputs (or use unmodifiable copies). Immutable objects are thread-safe without synchronisation and safe as map keys.

### Explanation
An **immutable object** can't change after construction. `String`, `Integer`, `LocalDate` and records are examples. Immutability removes whole categories of bugs: no one can modify the object behind your back, it's automatically thread-safe (nothing to synchronise), it's safe as a `HashMap` key, and you can share and cache it freely.

**Recipe for an immutable class**
1. Make the class `final` (or give it a private constructor), so a subclass can't add mutable state or override methods.
2. Make all fields `private final`.
3. Don't provide setters; methods that "change" something return a **new** object (`withAmount(...)`, like `LocalDate.plusDays`).
4. **Defensive copies** of mutable inputs and outputs: if the constructor receives a `List` or `Date`, copy it (`List.copyOf(list)`); if a getter returns a mutable field, return a copy or an unmodifiable view. Otherwise the caller who passed the list can still modify it later.
5. Don't let `this` escape during construction (e.g. registering a listener in the constructor).

**Why defensive copies matter, by example.** `new Order(items)` stores the caller's `ArrayList` directly. The caller later does `items.clear()`, and your "immutable" order is now empty. `List.copyOf(items)` stores an independent, unmodifiable copy and also rejects nulls.

**Records help but aren't automatic.** A record's fields are final, but if a component is a mutable `List`, the list itself can still change; copy it in the compact constructor.

### Answer
```java
public final class Order {
    private final String id;
    private final List<String> items;
    private final java.time.Instant createdAt;

    public Order(String id, List<String> items, java.time.Instant createdAt) {
        this.id = java.util.Objects.requireNonNull(id);
        this.items = List.copyOf(items);          // defensive, unmodifiable copy
        this.createdAt = createdAt;               // Instant is already immutable
    }
    public String id() { return id; }
    public List<String> items() { return items; } // already unmodifiable
    public Order withItem(String item) {          // "wither" returns a new object
        var copy = new java.util.ArrayList<>(items); copy.add(item);
        return new Order(id, copy, createdAt);
    }
}
```
- `final` fields also give **safe publication** guarantees under the Java Memory Model once the constructor finishes (don't leak `this` from the constructor).
- `Collections.unmodifiableList(list)` is a view: changes to the original still show through; `List.copyOf` copies.

### How to say it in the interview
"To make a class immutable I make it final, all fields private and final, provide no setters, return new instances for changes, and make defensive copies of any mutable inputs and outputs, for example with List.copyOf. Immutable objects are inherently thread-safe, safe as map keys and easy to reason about; records give most of this for free, except that mutable components still need copying."

### Key points
- final class, private final fields, no setters
- Defensive copies in and out
- Final-field publication guarantee
- Unmodifiable view vs copy

### Mistakes
- Returning the internal mutable list directly.

### Follow-ups
- Why are immutable objects naturally thread-safe? What's the cost (allocation) and how does the JVM mitigate it (escape analysis, cheap young-gen GC)?

## Serialization, reflection and annotations: what should a backend engineer know?
id: java-serialization-reflection
level: Medium
time: 8
tags: serialization, reflection, annotations, jackson, security
related: spring-proxies-aop

### Quick
Native Java serialization (`Serializable`) is fragile and a known security risk (deserialization gadgets); prefer JSON (Jackson), Protobuf or Avro with explicit schemas. Reflection lets frameworks inspect and invoke members at runtime (Spring, Hibernate, Jackson); annotations are metadata those frameworks read, with retention `SOURCE`, `CLASS` or `RUNTIME`.

### Explanation
**Serialization** turns an object into bytes (or text) so it can be stored or sent, and **deserialization** turns it back.
- **Java's built-in serialization** (`Serializable`, `ObjectOutputStream`) writes a binary format tied to class internals. It's fragile across versions (`serialVersionUID`) and has been the source of many security vulnerabilities: deserializing untrusted bytes can execute "gadget chains" in libraries on the classpath. Avoid it for anything crossing a trust boundary.
- **What backends actually use**: JSON (Jackson), Protobuf/Avro for Kafka and gRPC. These formats are explicit, language-neutral and evolve with schemas.

**Reflection** lets code inspect and use classes at runtime: list fields and methods, read annotations, create instances, call methods by name. It's how frameworks work:
- Spring scans classes for `@Component`, reads `@Autowired`/constructor parameters and creates beans.
- Jackson reads fields and getters to produce JSON.
- Hibernate reads `@Entity`/`@Column` to map tables and sets fields directly.
- JUnit finds methods annotated with `@Test`.
Costs: reflection is slower than direct calls (mitigated by caching `Method` objects and by `MethodHandle`s), bypasses compile-time checks, and needs extra configuration for GraalVM native images.

**Annotations** are metadata attached to code (`@Transactional`, `@NotNull`). They do nothing by themselves; something must read them, either at **compile time** (annotation processors like Lombok or MapStruct generate code) or at **runtime** via reflection (Spring, Jackson). Their **retention policy** (`SOURCE`, `CLASS`, `RUNTIME`) decides whether they're visible at runtime.

### Answer
- **serialVersionUID**: declare it, or class changes break deserialization of stored data.
- `transient` fields are skipped; `readObject`/`writeObject` customise; `readResolve` keeps singletons single.
- **Security**: never deserialize untrusted native Java streams; use serialization filters (`ObjectInputFilter`, Java 9) if you must.
- **Reflection** costs: slower than direct calls (much improved by `MethodHandle`s and JIT), bypasses encapsulation, blocked by module boundaries unless packages are opened, and complicates GraalVM native images.
- **Annotations**: `@Retention(RUNTIME)` + `@Target(METHOD)`; frameworks scan them at startup (Spring's `@Transactional` is read to build proxies).

### How to say it in the interview
"I avoid Java's native serialization because it's brittle and a known security risk with untrusted input; I use JSON with Jackson, or Protobuf/Avro for messaging. Reflection lets frameworks inspect classes and annotations at runtime; that's how Spring wires beans, Jackson maps JSON and Hibernate maps entities, at some performance and safety cost. Annotations are just metadata, processed either at compile time by annotation processors or at runtime via reflection depending on their retention."

### Key points
- Native serialization pitfalls and the safer alternatives
- serialVersionUID and transient
- Reflection's role in frameworks and its costs
- Annotation retention policies

### Mistakes
- Using Java serialization for caching or messaging between services (tight coupling to class versions).

### Follow-ups
- How does Jackson deserialize into an object without a setter? (Field access via reflection, `@JsonCreator` constructors, records.)
