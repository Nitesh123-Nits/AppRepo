title: Java 8+ Features
blurb: Lambdas, streams, Optional and CompletableFuture, including the gotchas and the coding exercises interviewers love.
group: Core Java

## Lambdas and functional interfaces (including custom ones)
id: java-lambdas-functional-interfaces
level: Easy
time: 7
tags: lambda, functional interface, method reference, effectively final
compile: yes
related: java-streams-basics

### Quick
A lambda is an implementation of a **functional interface** (exactly one abstract method), compiled via `invokedynamic` rather than an anonymous class. Captured local variables must be effectively final. Know the core types: `Function`, `BiFunction`, `Supplier`, `Consumer`, `Predicate`, `UnaryOperator`, `BinaryOperator`, plus primitive specialisations (`IntFunction`, `ToLongFunction`) that avoid boxing.

### Explanation
Before Java 8, passing behaviour (say, "how to compare two orders") meant writing an anonymous inner class with lots of boilerplate. A **lambda** is a short way to write that behaviour: `(a, b) -> Long.compare(a.total(), b.total())`.

A lambda needs a target type: a **functional interface**, meaning an interface with exactly **one abstract method**. The lambda becomes the implementation of that method. `@FunctionalInterface` is optional but makes the compiler check the "exactly one" rule.

**The built-in ones you'll use constantly** (`java.util.function`):
| Interface | Method | Shape | Example |
|---|---|---|---|
| `Supplier<T>` | `get()` | () → T | lazy defaults, factories |
| `Consumer<T>` | `accept(t)` | T → void | `list.forEach(System.out::println)` |
| `Function<T,R>` | `apply(t)` | T → R | mapping in streams |
| `Predicate<T>` | `test(t)` | T → boolean | filtering |
| `BiFunction`, `UnaryOperator`, `BinaryOperator` | | two args / same type | `reduce(0, Integer::sum)` |
Primitive specialisations (`IntPredicate`, `ToLongFunction`) avoid boxing.

**Method references** are shorthand for lambdas that just call a method: `String::length`, `this::validate`, `Order::new`.

**Capturing variables**: a lambda can use local variables from the enclosing method only if they're **effectively final** (never reassigned). That rule avoids confusing behaviour when the lambda runs later or on another thread.

**Custom functional interfaces** are useful when the built-ins don't fit, e.g. a function that throws a checked exception: `interface CheckedFunction<T, R> { R apply(T t) throws Exception; }`.

### Answer
```java
@FunctionalInterface
interface RetryPolicy {
    boolean shouldRetry(int attempt, Throwable error);
    default RetryPolicy and(RetryPolicy other) {
        return (a, e) -> shouldRetry(a, e) && other.shouldRetry(a, e);
    }
    static RetryPolicy maxAttempts(int n) { return (a, e) -> a < n; }
}
class Policies {
    static final RetryPolicy DEFAULT =
        RetryPolicy.maxAttempts(3).and((a, e) -> !(e instanceof IllegalArgumentException));
}
```
- **Method references**: static (`Integer::parseInt`), bound instance (`list::add`), unbound instance (`String::length`), constructor (`ArrayList::new`).
- **Default methods** let interfaces evolve; if two interfaces provide the same default, the class must override and may call `A.super.m()`.
- `this` inside a lambda refers to the enclosing instance (unlike anonymous classes).

### How to say it in the interview
"A lambda is a concise implementation of a functional interface, an interface with a single abstract method. I mostly use the java.util.function types: Supplier, Consumer, Function, Predicate and their bi- and primitive variants, plus method references. Captured local variables must be effectively final. I write custom functional interfaces when I need a different signature, for example one that throws a checked exception."

### Key points
- One abstract method; @FunctionalInterface is optional but documents intent
- Effectively final capture
- Four kinds of method reference
- Default/static methods and the diamond conflict rule

### Mistakes
- Checked exceptions inside lambdas: standard interfaces don't declare them; wrap or define a custom interface.

### Follow-ups
- How are lambdas different from anonymous inner classes at runtime? (No extra `.class` file per lambda; `LambdaMetafactory` creates the implementation lazily; non-capturing lambdas are singletons.)

## Stream API: intermediate vs terminal operations and laziness
id: java-streams-basics
level: Medium
time: 8
tags: streams, lazy evaluation, intermediate, terminal, short-circuit
related: java-map-vs-flatmap, java-collectors, java-parallel-streams

### Quick
A stream is a lazy pipeline: **intermediate** ops (`filter`, `map`, `sorted`, `distinct`, `limit`) build it and return a stream; nothing runs until a **terminal** op (`collect`, `forEach`, `reduce`, `count`, `findFirst`, `anyMatch`). Elements flow one at a time through the whole pipeline, and short-circuiting ops stop early. A stream can be consumed only once.

### Explanation
A **stream** is a pipeline that processes a sequence of elements: a **source** (a collection, a file, a range), zero or more **intermediate operations** (`filter`, `map`, `sorted`, `distinct`, `limit`), and one **terminal operation** (`collect`, `forEach`, `count`, `reduce`, `findFirst`, `anyMatch`).

**Laziness is the key idea.** Intermediate operations don't do anything when called; they just describe steps. Work happens only when the terminal operation runs, and elements flow through the whole pipeline **one at a time**. That allows short-circuiting: in
`orders.stream().filter(o -> o.total() > 10_000).map(Order::id).findFirst()`
Java stops at the first matching order; it doesn't filter the entire list first.

Other rules:
- A stream can be **consumed only once**; calling a second terminal operation throws `IllegalStateException`.
- Operations are **stateless** (`filter`, `map`) or **stateful** (`sorted`, `distinct`), which must see all elements before passing any on.
- Streams don't modify the source; lambdas inside them should have **no side effects** (don't add to an outside list from `map`; use `collect`).
- Primitive streams (`IntStream`, `mapToLong`) avoid boxing and offer `sum()`, `average()`.

**When to use**: transforming and aggregating collections readably. **When not**: when a simple loop is clearer, when you need checked exceptions, or when you need to break out early with complex conditions.

### Answer
- **Stateless** ops (`filter`, `map`) process element by element; **stateful** ops (`sorted`, `distinct`) need to see all elements first (memory, and they serialise parallel pipelines).
- **Short-circuiting**: `findFirst`, `anyMatch`, `limit` let infinite streams (`Stream.iterate`) terminate.
- `peek` is for debugging only; with some terminals (`count` on a sized stream in Java 9+) it may not run at all.
- Side effects in `map`/`filter` (mutating external lists) are a bug magnet, especially in parallel.
- Use primitive streams (`IntStream`, `mapToInt`, `sum()`) to avoid boxing.

### How to say it in the interview
"A stream pipeline has a source, lazy intermediate operations and one terminal operation that triggers execution; elements flow through one by one, which enables short-circuiting like findFirst or limit. Streams are single-use, don't modify their source, and the lambdas should be side-effect free. I use primitive streams to avoid boxing and fall back to loops when they're clearer."

### Key points
- Lazy until terminal
- Vertical (per-element) processing order
- Stateless vs stateful ops
- Single use; avoid side effects

### Mistakes
- Reusing a stream (`IllegalStateException: stream has already been operated upon`).
- Using `forEach` to build a collection instead of `collect`.

### Follow-ups
- In what order do `filter` and `map` print if both log? (Interleaved per element, not all filters first.)

## map() vs flatMap(), filter() and reduce()
id: java-map-vs-flatmap
level: Easy
time: 6
tags: map, flatmap, filter, reduce, streams
compile: yes
run: yes
related: java-streams-basics, java-collectors

### Quick
`map` transforms each element into exactly one element (`Stream<T>` → `Stream<R>`). `flatMap` maps each element to a stream and flattens them (`Stream<List<T>>` → `Stream<T>`), also used to chain `Optional`s. `filter` keeps matching elements. `reduce` folds elements with an identity and an associative accumulator.

### Explanation
- **`map(f)`** transforms each element into exactly **one** new element: a stream of 10 orders mapped with `Order::customerId` gives 10 customer ids.
- **`flatMap(f)`** transforms each element into **a stream of zero or more** elements and **flattens** them all into one stream. If each order has a list of line items, `orders.stream().flatMap(o -> o.items().stream())` gives one stream of all items across all orders. With plain `map` you'd get a stream of lists.

Think of `flatMap` as "map, then unpack one level of nesting". It's also how you combine `Optional`s (`opt.flatMap(this::findManager)`) without ending up with `Optional<Optional<…>>`.

- **`filter(predicate)`** keeps elements that match.
- **`reduce`** combines all elements into one value: `reduce(0L, Long::sum)` or with an identity and combiner. For common cases prefer specialised operations (`mapToLong(...).sum()`, `count()`, `max(comparator)`) or collectors, which are clearer.

**Example pipeline**: total revenue from paid orders' items priced over ₹500:
`orders.stream().filter(Order::isPaid).flatMap(o -> o.items().stream()).filter(i -> i.price() > 50_000).mapToLong(Item::lineTotal).sum()`.

### Answer
```java
class Main {
    record Order(String customer, List<String> items, double total) {}
    public static void main(String[] args) {
        List<Order> orders = List.of(
            new Order("a", List.of("pen", "book"), 30),
            new Order("b", List.of("book"), 15),
            new Order("a", List.of("lamp"), 45));

        List<String> distinctItems = orders.stream()
            .flatMap(o -> o.items().stream())            // Stream<String>
            .distinct().sorted().toList();                // [book, lamp, pen]

        double bigTotal = orders.stream()
            .filter(o -> o.total() > 20)
            .map(Order::total)
            .reduce(0.0, Double::sum);                    // 75.0

        if (!distinctItems.equals(List.of("book", "lamp", "pen")) || bigTotal != 75.0) throw new AssertionError();
    }
}
```
- `reduce` requires an **associative** accumulator (and a combiner for parallel); for sums prefer `mapToDouble(...).sum()`.
- `Stream.toList()` (Java 16) returns an unmodifiable list; `Collectors.toList()` makes no such promise.

### How to say it in the interview
"map is one-to-one: each element becomes one result. flatMap is one-to-many: each element becomes a stream and the streams are flattened into one, which I use for nested collections or chaining Optionals. filter keeps matching elements, and reduce folds the stream into a single value, though for sums and counts I prefer the specialised operations."

### Key points
- One-to-one vs one-to-many + flatten
- Optional.flatMap avoids `Optional<Optional<T>>`
- reduce identity + associativity

### Mistakes
- `map(o -> o.items())` then wondering why you have a stream of lists.

### Follow-ups
- Implement word frequency with streams ([[java-collectors]]).

## Collectors: groupingBy, partitioningBy, toMap and friends
id: java-collectors
level: Medium
time: 10
tags: collectors, groupingby, partitioningby, tomap, streams coding
compile: yes
run: yes
related: java-map-vs-flatmap, java-streams-basics

### Quick
`groupingBy(classifier, downstream)` builds `Map<K, List<V>>` or aggregates with a downstream collector (`counting`, `summingInt`, `mapping`, `maxBy`). `partitioningBy` splits into `true`/`false`. `toMap` throws on duplicate keys unless you pass a merge function. `joining`, `teeing` (Java 12) and `collectingAndThen` round out the set.

### Explanation
`collect(...)` is the terminal operation that builds a result container from a stream; `Collectors` provides ready-made recipes.

- **`toList()` / `toSet()`**: gather elements. Java 16's `stream.toList()` returns an unmodifiable list.
- **`toMap(keyFn, valueFn)`**: builds a map. It **throws `IllegalStateException` on duplicate keys** unless you pass a merge function: `toMap(User::email, u -> u, (a, b) -> a)`. Pass a map supplier if you need a specific type (`LinkedHashMap::new`).
- **`groupingBy(classifier)`**: SQL's GROUP BY. `groupingBy(Order::status)` → `Map<Status, List<Order>>`. Add a **downstream collector** to aggregate per group: `groupingBy(Order::city, counting())`, `groupingBy(Order::city, summingLong(Order::total))`, `groupingBy(Order::city, mapping(Order::id, toSet()))`.
- **`partitioningBy(predicate)`**: splits into exactly two groups, `true` and `false` (both keys always present).
- **`joining(", ", "[", "]")`**: concatenates strings.
- **`summarizingLong`**: count, sum, min, max, average in one pass.

**Example**: revenue per city for delivered orders, sorted map:
`orders.stream().filter(Order::isDelivered).collect(groupingBy(Order::city, TreeMap::new, summingLong(Order::total)))`.

### Answer
Common coding-round tasks, all in one runnable snippet:
```java
class Main {
    record Emp(String name, String dept, int salary) {}
    public static void main(String[] args) {
        List<Emp> emps = List.of(new Emp("Asha", "eng", 120), new Emp("Ravi", "eng", 150),
                                 new Emp("Meera", "ops", 90), new Emp("John", "ops", 95));

        // 1. Count employees per department
        Map<String, Long> perDept = emps.stream().collect(Collectors.groupingBy(Emp::dept, Collectors.counting()));
        // 2. Highest paid per department
        Map<String, Optional<Emp>> top = emps.stream().collect(
            Collectors.groupingBy(Emp::dept, Collectors.maxBy(Comparator.comparingInt(Emp::salary))));
        // 3. Second highest salary overall
        int second = emps.stream().map(Emp::salary).distinct().sorted(Comparator.reverseOrder()).skip(1).findFirst().orElseThrow();
        // 4. Word frequency, sorted by count desc
        String text = "to be or not to be";
        Map<String, Long> freq = Arrays.stream(text.split("\\s+"))
            .collect(Collectors.groupingBy(w -> w, LinkedHashMap::new, Collectors.counting()));
        // 5. First non-repeating character
        Character firstUnique = "swiss".chars().mapToObj(c -> (char) c)
            .collect(Collectors.groupingBy(c -> c, LinkedHashMap::new, Collectors.counting()))
            .entrySet().stream().filter(e -> e.getValue() == 1).map(Map.Entry::getKey).findFirst().orElse(null);
        // 6. Names by department, comma-joined
        Map<String, String> names = emps.stream().collect(
            Collectors.groupingBy(Emp::dept, TreeMap::new, Collectors.mapping(Emp::name, Collectors.joining(", "))));
        // 7. toMap with a merge function (duplicate keys)
        Map<String, Integer> payroll = emps.stream().collect(Collectors.toMap(Emp::dept, Emp::salary, Integer::sum));
        // 8. Partition by salary
        Map<Boolean, List<Emp>> rich = emps.stream().collect(Collectors.partitioningBy(e -> e.salary() > 100));

        if (perDept.get("eng") != 2 || !top.get("ops").get().name().equals("John") || second != 120
            || freq.get("to") != 2 || firstUnique != 'w' || !names.get("eng").equals("Asha, Ravi")
            || payroll.get("eng") != 270 || rich.get(true).size() != 2) throw new AssertionError();
    }
}
```
- `toMap` default map type is `HashMap`; it throws `IllegalStateException` on duplicates and `NullPointerException` on null values.

### How to say it in the interview
"Collectors turn a stream into a container: toList, toSet and toMap, where toMap needs a merge function if keys can repeat. groupingBy is the GROUP BY of streams and takes a downstream collector like counting, summing or mapping; partitioningBy splits into true and false; joining builds strings. I pass a map supplier when I need ordering, like TreeMap::new."

### Key points
- groupingBy + downstream collectors
- toMap duplicate-key behaviour and merge function
- Choosing the map supplier (LinkedHashMap, TreeMap) for ordering

### Mistakes
- Forgetting that `groupingBy` result order is unspecified unless you supply a map factory.

### Follow-ups
- Top 3 most frequent words (sort entries by value desc, `limit(3)`); group then average with `averagingInt`.

## Optional: how should it be used?
id: java-optional
level: Easy
time: 5
tags: optional, null handling, api design
related: java-map-vs-flatmap

### Quick
`Optional<T>` is a **return type** that says "may be absent". Chain with `map`, `flatMap`, `filter`, `orElse`, `orElseGet`, `orElseThrow`. Don't use it for fields, method parameters, collections or serialization.

### Explanation
`Optional<T>` is a container that **either holds a value or is empty**. Its purpose is to make "this method might not return anything" explicit in the API, so callers are forced to think about the empty case instead of getting a surprise `NullPointerException`.

**Good uses**
- As a **return type** for lookups that may find nothing: `Optional<User> findByEmail(String email)` (Spring Data does this).
- Fluent handling: `findByEmail(e).map(User::name).orElse("guest")`, `orElseThrow(() -> new UserNotFoundException(e))`, `ifPresentOrElse(...)`.

**Avoid**
- `Optional` as **fields**, **method parameters** or in **collections**: it adds allocation and noise; use null checks, overloads, or empty collections instead.
- Calling `get()` without checking (it throws `NoSuchElementException`, which is just an NPE with a different name). Prefer `orElseThrow()`.
- `orElse(expensiveCall())` when the default is costly: `orElse`'s argument is always evaluated; use `orElseGet(() -> expensiveCall())`.
- Returning `null` from a method declared to return `Optional`.
- `Optional<List<X>>`: return an empty list instead.

### Answer
```text
userRepo.findById(id)                 // Optional<User>
        .map(User::getEmail)
        .filter(e -> e.endsWith("@corp.com"))
        .orElseThrow(() -> new NotFoundException(id));
```
- `orElse(expensive())` always evaluates its argument; `orElseGet(() -> expensive())` only when empty.
- `Optional.get()` without a check is just a NullPointerException in disguise; prefer `orElseThrow()`.
- Return empty collections, not `Optional<List<T>>`.
- Primitive variants: `OptionalInt`, `OptionalLong`, `OptionalDouble`.

### How to say it in the interview
"I use Optional as a return type when a result may be absent, so the API forces callers to handle the empty case, and I work with map, filter, orElseThrow and orElseGet rather than isPresent plus get. I don't use it for fields, parameters or collections, and I remember that orElse always evaluates its argument while orElseGet is lazy."

### Key points
- Return type only
- orElse vs orElseGet evaluation
- Avoid get(); prefer orElseThrow
- Empty collections over Optional collections

### Mistakes
- `if (opt.isPresent()) opt.get()` everywhere (works, misses the point).

### Follow-ups
- Why isn't `Optional` `Serializable`? (Designed only as a return type.)

## Parallel streams: when do they help and when do they hurt?
id: java-parallel-streams
level: Medium
time: 6
tags: parallel streams, forkjoinpool, commonpool, performance
related: forkjoin-work-stealing, java-streams-basics

### Quick
Parallel streams split the source with a `Spliterator` and run on the shared `ForkJoinPool.commonPool()` (parallelism = cores − 1). They help for large, CPU-bound, easily splittable data (arrays, `ArrayList`, `IntStream.range`) with cheap, stateless, associative operations. They hurt for small data, I/O, `LinkedList`/iterators, ordered/stateful ops, and inside servers where the common pool is shared.

### Explanation
`parallelStream()` (or `.parallel()`) splits the data into chunks, processes chunks on multiple threads of the **common ForkJoinPool**, and combines results. It sounds like free speed, but it often isn't.

**It helps when** all of these hold:
- lots of data (hundreds of thousands of elements or more) or expensive per-element CPU work,
- a source that splits cheaply (`ArrayList`, arrays, `IntStream.range`; not `LinkedList` or I/O streams),
- independent, stateless operations without shared mutable state,
- associative combining (sums, max, collectors designed for it).

**It hurts when**
- the dataset is small: splitting and thread coordination cost more than the work;
- the work is **I/O** (HTTP calls, DB queries): the common pool has only about *(CPU cores − 1)* threads, and blocking them starves every other parallel stream and `CompletableFuture` in the JVM;
- order-dependent operations (`forEachOrdered`, `limit`, `findFirst`) force extra coordination;
- you mutate shared state (race conditions).

In a **web server**, request threads already run in parallel; making each request use parallel streams usually just adds contention. Measure with JMH or real load before enabling it.

### Answer
- Never do blocking I/O in a parallel stream: you starve the common pool used by every other parallel stream and by `CompletableFuture` async defaults.
- `forEach` is unordered in parallel; `forEachOrdered` restores order at a cost.
- Thread-unsafe side effects (adding to an `ArrayList`) corrupt data; use collectors.
- Measure with JMH; the NQ model: parallel pays off when N × Q (elements × cost per element) is large.

### How to say it in the interview
"Parallel streams split work across the common ForkJoinPool. They pay off only for large, CPU-bound, easily splittable data with stateless operations and associative reductions. They hurt for small collections, ordered operations or anything doing I/O, because blocking the shared common pool affects the whole JVM. In request-handling services I rarely use them, and I'd benchmark before doing so."

### Key points
- Common pool sharing in a server
- Good sources and operations
- CPU-bound only; measure

### Mistakes
- Making a request handler "faster" with `.parallel()` on a 20-element list that calls a remote API.

### Follow-ups
- How would you run a parallel stream in a custom pool? (Submit the stream computation as a task to your own `ForkJoinPool`; it uses that pool, an implementation detail rather than a documented guarantee.)

## CompletableFuture: composing async work
id: java-completablefuture
level: Hard
time: 12
tags: completablefuture, async, thenapply, thencompose, exceptionally, allof, executor
compile: yes
run: yes
related: thread-pool-executor, java-virtual-threads, java-structured-concurrency

### Quick
`CompletableFuture` composes asynchronous steps: `thenApply` (sync transform), `thenCompose` (chain another future, avoiding nested futures), `thenCombine` (join two), `allOf`/`anyOf` (fan-in), `exceptionally`/`handle`/`whenComplete` (errors), `orTimeout`/`completeOnTimeout` (Java 9). Always pass your own executor for blocking work; the default is the common ForkJoinPool.

### Explanation
A `CompletableFuture<T>` represents a value that will be available later, plus a way to say **what to do when it arrives** without blocking a thread to wait.

**Building pipelines**
- Start async work: `supplyAsync(() -> callInventory(id), executor)`.
- Transform the result: `thenApply(stock -> stock > 0)`.
- Chain another async call that depends on it: `thenCompose(ok -> reserveAsync(id))` (like `flatMap`, avoids `CompletableFuture<CompletableFuture<…>>`).
- Combine two independent calls: `priceFuture.thenCombine(stockFuture, (price, stock) -> new Quote(price, stock))`.
- Wait for many: `allOf(f1, f2, f3)` then read each with `join()`; or `anyOf` for the first.
- Handle errors: `exceptionally(ex -> fallback)` or `handle((value, ex) -> …)`; add a deadline with `orTimeout(2, SECONDS)` or `completeOnTimeout(default, …)`.

**Example**: a product page needs details, price and reviews from three services. Calling them sequentially takes 120 + 80 + 150 ms = 350 ms; firing all three with `supplyAsync` and combining takes ~150 ms (the slowest).

**Pitfalls**
- Without an executor argument, async methods use the **common ForkJoinPool**, which is wrong for blocking I/O. Pass a dedicated, bounded executor (or a virtual-thread executor on Java 21).
- Exceptions are wrapped in `CompletionException`; unwrap the cause when handling.
- `join()`/`get()` block; calling them right after starting work defeats the purpose.
- Lost context: MDC/trace ids and security context aren't automatically propagated to other threads.

### Answer
```java
class Main {
    static final ExecutorService IO = Executors.newFixedThreadPool(8);
    static CompletableFuture<String> profile(int id) { return CompletableFuture.supplyAsync(() -> "user" + id, IO); }
    static CompletableFuture<Integer> orders(String user) { return CompletableFuture.supplyAsync(() -> user.length(), IO); }
    static CompletableFuture<Double> rating(int id) { return CompletableFuture.supplyAsync(() -> 4.5, IO); }

    public static void main(String[] args) {
        CompletableFuture<String> summary = profile(42)
            .thenCompose(Main::orders)                          // dependent call
            .thenCombine(rating(42), (n, r) -> n + " orders, rating " + r) // independent call in parallel
            .orTimeout(2, TimeUnit.SECONDS)
            .exceptionally(ex -> "fallback summary");           // recover from failure or timeout
        String s = summary.join();
        if (!s.equals("6 orders, rating 4.5")) throw new AssertionError(s);

        List<CompletableFuture<String>> all = IntStream.range(0, 5).mapToObj(Main::profile).toList();
        List<String> users = CompletableFuture.allOf(all.toArray(new CompletableFuture[0]))
            .thenApply(v -> all.stream().map(CompletableFuture::join).toList()).join();
        if (users.size() != 5) throw new AssertionError();
        IO.shutdown();
    }
}
```
- Non-`Async` callbacks run on whichever thread completes the previous stage (or the caller if already complete); `*Async` variants hop to an executor.
- `join` throws unchecked `CompletionException`; `get` throws checked `ExecutionException`.
- Exceptions propagate down the chain until handled; an unhandled failed future that nobody joins fails silently.
- Cancellation does **not** interrupt the running task.

### How to say it in the interview
"CompletableFuture lets me compose asynchronous steps without blocking: thenApply to transform, thenCompose to chain dependent async calls, thenCombine and allOf to run independent calls in parallel, and exceptionally or handle plus orTimeout for failures and deadlines. For I/O I always pass a dedicated executor instead of relying on the common ForkJoinPool, and I make sure tracing context is propagated."

### Key points
- thenApply vs thenCompose vs thenCombine
- allOf fan-in pattern
- Error handling and timeouts
- Custom executor for blocking calls
- Callback thread semantics

### Mistakes
- `supplyAsync` with blocking HTTP calls on the common pool.
- Calling `join()` inside a pipeline step (blocks a pool thread, can deadlock a small pool).

### Follow-ups
- With virtual threads, do you still need CompletableFuture? (Often not for fan-out I/O: plain blocking code on virtual threads + structured concurrency reads more simply.)
