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

### Answer
- **Stateless** ops (`filter`, `map`) process element by element; **stateful** ops (`sorted`, `distinct`) need to see all elements first (memory, and they serialise parallel pipelines).
- **Short-circuiting**: `findFirst`, `anyMatch`, `limit` let infinite streams (`Stream.iterate`) terminate.
- `peek` is for debugging only; with some terminals (`count` on a sized stream in Java 9+) it may not run at all.
- Side effects in `map`/`filter` (mutating external lists) are a bug magnet, especially in parallel.
- Use primitive streams (`IntStream`, `mapToInt`, `sum()`) to avoid boxing.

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

### Answer
- Never do blocking I/O in a parallel stream: you starve the common pool used by every other parallel stream and by `CompletableFuture` async defaults.
- `forEach` is unordered in parallel; `forEachOrdered` restores order at a cost.
- Thread-unsafe side effects (adding to an `ArrayList`) corrupt data; use collectors.
- Measure with JMH; the NQ model: parallel pays off when N × Q (elements × cost per element) is large.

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
