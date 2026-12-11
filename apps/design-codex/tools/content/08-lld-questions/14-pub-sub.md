---
id: pub-sub-system
title: Design an In-Memory Pub/Sub Message Broker
level: Medium
companies: Amazon, Microsoft, Uber, Flipkart, PhonePe, Confluent, Atlassian
summary: Topics, publishers, subscribers with independent offsets, consumer groups, ordering per partition, retries and dead letters — Kafka-lite in Java.
---
## 1. Requirements

- Create topics; publishers publish messages to a topic.
- Subscribers subscribe to topics and receive every message published after (or from) their offset.
- Each subscriber consumes at its own pace (independent offsets) — slow consumers don't block others.
- **Consumer groups:** within a group, each message is processed by one member.
- Ordering preserved per topic partition; retries with a limit, then a dead-letter queue.
- Thread-safe; replay from an offset.

## 2. Model

```mermaid
classDiagram
  class Broker {
    +createTopic(String name, int partitions)
    +publish(String topic, String key, String payload)
    +subscribe(String topic, String group, Subscriber s)
  }
  class Topic { -String name -List~Partition~ partitions }
  class Partition { -List~Message~ log +append(Message m) long +read(long offset) Message }
  class Message { <<record>> offset key payload timestamp }
  class Subscriber { <<interface>> +onMessage(Message m) }
  class ConsumerWorker { -Partition partition -long offset -Subscriber s +run() }
  Broker o-- Topic
  Topic *-- Partition
  Partition *-- Message
  ConsumerWorker --> Partition
  ConsumerWorker --> Subscriber
```

Design: each partition is an **append-only log** (like Kafka). Each (group, partition) has **one worker thread** with its own offset — this gives per-partition ordering, independent progress per group, and one-member-per-message within a group.

## 3. Code

```java
public record Message(long offset, String key, String payload, Instant timestamp) {}
public interface Subscriber { void onMessage(Message m) throws Exception; }

public final class Partition {
    private final List<Message> log = new ArrayList<>();
    private final ReentrantLock lock = new ReentrantLock();
    private final Condition newData = lock.newCondition();

    public long append(String key, String payload) {
        lock.lock();
        try { long off = log.size(); log.add(new Message(off, key, payload, Instant.now())); newData.signalAll(); return off; }
        finally { lock.unlock(); }
    }
    /** Blocks until a message at `offset` exists or the timeout passes. */
    public Optional<Message> read(long offset, long timeoutMs) throws InterruptedException {
        lock.lock();
        try {
            long deadline = System.nanoTime() + TimeUnit.MILLISECONDS.toNanos(timeoutMs);
            while (offset >= log.size()) {
                long left = deadline - System.nanoTime();
                if (left <= 0) return Optional.empty();
                newData.awaitNanos(left);
            }
            return Optional.of(log.get((int) offset));
        } finally { lock.unlock(); }
    }
}

public final class Topic {
    private final String name; private final List<Partition> partitions;
    Topic(String name, int n) { this.name = name; this.partitions = IntStream.range(0, n).mapToObj(i -> new Partition()).toList(); }
    Partition partitionFor(String key) { return partitions.get(Math.floorMod(Objects.hashCode(key), partitions.size())); }
    List<Partition> partitions() { return partitions; }
}

/** One worker per (group, partition): sequential delivery = per-partition ordering. */
final class ConsumerWorker implements Runnable {
    private final Partition partition; private final Subscriber subscriber; private final String name;
    private final int maxAttempts; private final List<Message> deadLetters;
    private long offset; private volatile boolean running = true;

    ConsumerWorker(String name, Partition p, Subscriber s, long startOffset, int maxAttempts, List<Message> dlq) {
        this.name = name; partition = p; subscriber = s; offset = startOffset; this.maxAttempts = maxAttempts; deadLetters = dlq;
    }
    public void run() {
        while (running) {
            try {
                Optional<Message> m = partition.read(offset, 100);
                if (m.isEmpty()) continue;
                deliver(m.get());
                offset++;                                              // commit after processing → at-least-once
            } catch (InterruptedException e) { Thread.currentThread().interrupt(); return; }
        }
    }
    private void deliver(Message m) throws InterruptedException {
        for (int attempt = 1; ; attempt++) {
            try { subscriber.onMessage(m); return; }
            catch (Exception ex) {
                if (attempt >= maxAttempts) { deadLetters.add(m); return; }   // park poison message, move on
                Thread.sleep(10L * (1L << attempt));                          // exponential backoff
            }
        }
    }
    void stop() { running = false; }
    long offset() { return offset; }
}

public final class Broker implements AutoCloseable {
    private final Map<String, Topic> topics = new ConcurrentHashMap<>();
    private final List<ConsumerWorker> workers = new CopyOnWriteArrayList<>();
    private final ExecutorService pool = Executors.newCachedThreadPool();
    private final Map<String, Set<String>> groupsByTopic = new ConcurrentHashMap<>();
    private final List<Message> deadLetters = new CopyOnWriteArrayList<>();

    public void createTopic(String name, int partitions) {
        if (topics.putIfAbsent(name, new Topic(name, partitions)) != null) throw new IllegalArgumentException("Topic exists: " + name);
    }
    public long publish(String topic, String key, String payload) { return topic(topic).partitionFor(key).append(key, payload); }

    /** One subscriber per group in this simplified version; each partition gets its own worker thread. */
    public void subscribe(String topic, String group, Subscriber s, long fromOffset) {
        if (!groupsByTopic.computeIfAbsent(topic, t -> ConcurrentHashMap.newKeySet()).add(group))
            throw new IllegalArgumentException("Group " + group + " already subscribed to " + topic);
        List<Partition> parts = topic(topic).partitions();
        for (int i = 0; i < parts.size(); i++) {
            ConsumerWorker w = new ConsumerWorker(group + "-p" + i, parts.get(i), s, fromOffset, 3, deadLetters);
            workers.add(w); pool.submit(w);
        }
    }
    public List<Message> deadLetters() { return deadLetters; }
    private Topic topic(String name) { return Optional.ofNullable(topics.get(name)).orElseThrow(() -> new IllegalArgumentException("No topic " + name)); }
    @Override public void close() { workers.forEach(ConsumerWorker::stop); pool.shutdownNow(); }
}

public class Main {
    public static void main(String[] args) throws Exception {
        try (Broker broker = new Broker()) {
            broker.createTopic("orders", 2);
            ConcurrentLinkedQueue<String> billing = new ConcurrentLinkedQueue<>(), email = new ConcurrentLinkedQueue<>();
            broker.subscribe("orders", "billing", m -> billing.add(m.key() + ":" + m.payload()), 0);
            broker.subscribe("orders", "email", m -> {
                if (m.payload().contains("poison")) throw new IllegalStateException("bad payload");
                email.add(m.payload());
            }, 0);
            for (int i = 1; i <= 5; i++) broker.publish("orders", "order-" + (i % 2), "created#" + i);
            broker.publish("orders", "order-9", "poison");
            Thread.sleep(600);
            System.out.println("billing got " + billing.size() + ", email got " + email.size() + ", DLQ " + broker.deadLetters().size());
        }
    }
}
```

## 4. Discussion

- **Log + offsets** instead of per-subscriber queues: one copy of each message, any number of groups, replay by resetting offsets.
- **Ordering** per partition by key (same key → same partition → one worker thread).
- **Delivery semantics:** offset advanced after processing → at-least-once; subscribers must be idempotent.
- **Consumer groups with multiple members:** assign partitions to members (round-robin) and rebalance on join/leave — the same partition is never processed by two members of a group.
- **Retention:** trim logs by time/size; slow consumers whose offset falls behind the trimmed head must reset.
- **Backpressure:** consumers pull at their own pace (the log buffers); bounded retention protects memory.
- Compare with the HLD: [[distributed-message-queue]].
