title: Java Fundamentals
blurb: The language mechanics behind most "explain this" questions: JVM pipeline, memory semantics, Strings, equality, exceptions, generics and modern types.
group: Core Java

## What are the JDK, JRE and JVM, and how does Java code run?
id: java-jdk-jre-jvm
level: Easy
time: 6
tags: jdk, jre, jvm, bytecode, compilation, jit
related: jvm-architecture-class-loading, jit-escape-analysis

### Quick
The **JDK** is the development kit (compiler `javac`, tools like `jcmd`, `jfr`, plus a runtime). The **JRE** is the runtime (JVM + class libraries); since Java 11 it's no longer shipped separately. The **JVM** loads `.class` bytecode, verifies it, interprets it and JIT-compiles hot code to native machine code.

### Answer
1. `javac` compiles `.java` source to platform-independent **bytecode** (`.class`).
2. The JVM's **class loaders** load classes lazily on first use; the **verifier** checks bytecode safety.
3. The **interpreter** starts executing immediately; the **JIT** (C1 then C2 in tiered compilation) compiles hot methods using runtime profiles (inlining, escape analysis).
4. The **garbage collector** manages heap memory.

"Write once, run anywhere" comes from bytecode + a JVM per platform. Since Java 9 you can build trimmed runtimes with `jlink`, and GraalVM `native-image` compiles ahead of time (fast startup, no JIT warm-up, closed-world limits on reflection).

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

### Answer
```java
void reassign(List<String> l) { l = new ArrayList<>(); }   // caller unaffected
void mutate(List<String> l)   { l.add("x"); }               // caller sees "x"
```
- 8 primitives: `byte, short, int, long, float, double, char, boolean`; stored in the stack frame or inline in the object.
- **Autoboxing pitfalls**: `Integer a = 127, b = 127; a == b` is true (cached), with 128 it's false; unboxing a `null` throws `NullPointerException`; boxing in hot loops allocates.
- Use `long` for money in minor units or `BigDecimal`; never `double` for currency.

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

### Answer
- `String a = "hi"; String b = "hi";` → same pooled object; `new String("hi")` creates a new heap object (`intern()` returns the pooled one).
- Why immutable: security (class names, file paths, credentials can't change after checks), thread safety, hash caching, pool sharing.
- Since Java 9, **compact strings** store Latin-1 text in a `byte[]` (1 byte/char).
- `+` in a single expression is compiled efficiently (`invokedynamic` string concat since Java 9); `+=` inside a loop creates a new string each iteration → `O(n²)`.
- Passwords: prefer `char[]` so they can be wiped (strings linger until GC and may appear in heap dumps).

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

### Answer
- Hierarchy: `Throwable` → `Exception` (checked, except `RuntimeException` subtree) and `Error`.
- **Modern practice** (and Spring's choice): mostly unchecked domain exceptions, translated at boundaries (`@ControllerAdvice` maps them to HTTP responses).
- **try-with-resources** closes `AutoCloseable` resources in reverse order and records close failures as *suppressed* exceptions.
- Wrap and preserve the cause: `throw new OrderFailedException("order " + id, e);`
- `finally` runs even after `return` (a `return` inside `finally` overrides the earlier one: don't do it).
- Don't use exceptions for control flow in hot paths: stack-trace capture is expensive.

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

### Answer
- **serialVersionUID**: declare it, or class changes break deserialization of stored data.
- `transient` fields are skipped; `readObject`/`writeObject` customise; `readResolve` keeps singletons single.
- **Security**: never deserialize untrusted native Java streams; use serialization filters (`ObjectInputFilter`, Java 9) if you must.
- **Reflection** costs: slower than direct calls (much improved by `MethodHandle`s and JIT), bypasses encapsulation, blocked by module boundaries unless packages are opened, and complicates GraalVM native images.
- **Annotations**: `@Retention(RUNTIME)` + `@Target(METHOD)`; frameworks scan them at startup (Spring's `@Transactional` is read to build proxies).

### Key points
- Native serialization pitfalls and the safer alternatives
- serialVersionUID and transient
- Reflection's role in frameworks and its costs
- Annotation retention policies

### Mistakes
- Using Java serialization for caching or messaging between services (tight coupling to class versions).

### Follow-ups
- How does Jackson deserialize into an object without a setter? (Field access via reflection, `@JsonCreator` constructors, records.)
