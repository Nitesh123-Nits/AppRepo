---
name: kafka-messaging
description: "Configures and writes Kafka producers and consumers with Spring Kafka - partition keys, acks, idempotent producer, offset commits, retries, dead-letter topics, rebalancing and lag. Use when producing or consuming Kafka messages, sizing partitions, or fixing lost, duplicate, stuck or out-of-order messages."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Kafka Producers and Consumers

## Purpose

Move messages through Kafka with known guarantees about loss, order and repetition.

## Scope

Covers clients and topic settings. Outbox and sagas are in event-driven-architecture.

## When to use

- Writing or reviewing a producer, consumer or topic configuration.
- Messages are lost, repeated, stuck or out of order.

## When not to use

- Request and reply with a waiting user.
- Small task queues without replay. A database queue or RabbitMQ is simpler.

## Prerequisites

- Kafka 3.x or 4.x, a schema strategy, and known peak rates.

## Core principles

- Order exists only inside a partition, and the key chooses the partition.
- At least once is the practical default. Make handlers idempotent.
- One bad message must not stop a partition forever, and must not disappear either.

## Mandatory engineering rules

1. Produce with `acks=all` and idempotence on (the default since 3.0), and use replication factor 3 with `min.insync.replicas=2`.
2. Choose the key by what needs ordering, usually the aggregate id. Check that no key dominates.
3. Handle the result of every send. `send()` returns before the broker has the message.
4. Choose the partition count for peak throughput and the largest consumer group you expect. Adding partitions later changes which partition a key goes to.
5. Commit offsets after processing, not before. Turn auto-commit off (Spring Kafka does) and keep the handler idempotent.
6. Finish each poll within `max.poll.interval.ms`. Lower `max.poll.records` before raising the interval.
7. Separate errors: retry transient ones with backoff, and send permanent ones (cannot parse, invalid) straight to a dead-letter topic.
8. Keep the original topic, partition, offset, key and the error in the dead-letter headers. Alert on it, and have a tested replay tool.
9. Know that non-blocking retry topics give up ordering for the retried message.
10. Use explicit schemas (Avro, Protobuf or JSON Schema) with a compatibility rule checked in CI.
11. Use the cooperative-sticky assignor or the newer consumer protocol, and static membership, to soften rebalances during deploys.
12. Set retention on purpose. Kafka deletes by time or size whether or not anyone has read the message.

## Recommended implementation patterns

- Batch listeners with one database transaction per batch for throughput.
- Compacted topics for "latest state per key", with tombstones for deletion.
- Transactions (`read_committed`) for read-process-write inside Kafka. They do not cover your database.

## Project structure

```
messaging/
├── KafkaConfig.java         # error handler, backoff, dead letters
├── OrderEventsListener.java # parse and hand over
└── topics.yaml              # partitions, retention, owner
```

## Naming conventions

- Topics: `<domain>.<entity>.v<version>`, dead letters add `.dlt`.
- The consumer group is the name of the application, not of the topic.

## Security requirements

- Use TLS and SASL, with ACLs per application: who may read and who may write.
- Topics keep personal data until retention ends. Store ids, or encrypt with a key per person that you can delete.

## Performance considerations

- Increase `linger.ms` (5 to 20) and use `lz4` or `zstd` for throughput.
- Alert on lag in time, not only in messages.

## Testing requirements

- Use an embedded or container broker: a duplicate, an unparsable message, a failing handler.
- Stop a consumer in the middle of a batch and check that nothing is lost.
- Assert that invalid messages arrive in the dead-letter topic with headers.

## Anti-patterns

- Catching an exception in the listener and logging it. The offset is committed and the message is gone.
- Infinite retries on a message that can never succeed.
- Starting threads in a listener and returning at once.
- A random key, or none, when order matters.

## Code examples

- [`examples/KafkaConsumerConfig.java`](examples/KafkaConsumerConfig.java): Backoff for errors that may pass, dead letters for those that will not.

## Implementation checklist

- [ ] The key matches the ordering that the business needs.
- [ ] Offsets are committed only after the effect is durable.
- [ ] Every handler tolerates a repeated message.
- [ ] Permanent errors reach a dead-letter topic with an alert.
- [ ] Lag in seconds is monitored per group.

## Definition of Done

- Restarting any consumer or broker loses nothing, shown by a test.
- A poisoned message delays its partition by seconds, not for good.

## References

- [Apache Kafka documentation](https://kafka.apache.org/documentation/)
- [Spring for Apache Kafka](https://docs.spring.io/spring-kafka/reference/)
