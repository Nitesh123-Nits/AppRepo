---
id: cap-pacelc
title: CAP and PACELC
summary: What the CAP theorem really says, why "CA" isn't a real choice, and how PACELC captures the everyday latency trade-off.
---
## The CAP theorem

In a distributed data store, when a **network partition (P)** occurs, you must choose between:

- **Consistency (C)** — every read sees the most recent write (linearizability), or gets an error.
- **Availability (A)** — every request to a non-failed node gets a non-error response, possibly stale.

Partitions are not optional in real networks (switches fail, GC pauses look like partitions, cross-region links drop). So the practical choice is **CP or AP during a partition**. "CA" only describes a single-node system.

```mermaid
flowchart TB
  subgraph DC1[Region A]
    N1[(Replica 1)]
  end
  subgraph DC2[Region B]
    N2[(Replica 2)]
  end
  N1 x--x|partition| N2
  C1[Client writes x=2 in A] --> N1
  C2[Client reads x in B] --> N2
```

During the partition the client in region B asks for `x`:
- **CP choice:** replica 2 refuses (or the write in A is rejected because it can't reach a quorum) → correct but unavailable.
- **AP choice:** replica 2 answers `x=1` → available but stale; the replicas reconcile after the partition heals.

| System | Typical behaviour | Why |
|---|---|---|
| ZooKeeper, etcd, Consul (KV) | CP | Coordination data must be correct (leader election, locks) |
| Spanner, CockroachDB | CP | Consensus per range; minority side becomes unavailable |
| HBase, MongoDB (majority writes/reads) | CP-leaning | Single primary per shard |
| Cassandra, DynamoDB (default), Riak | AP | Leaderless, tunable consistency, hinted handoff |
| DNS, CDN caches | AP | Serve stale rather than fail |

> [!NOTE] Real systems are tunable rather than strictly CP or AP. Cassandra with `QUORUM` reads and writes behaves much more consistently than with `ONE`. Choose **per operation**, not per company.

## PACELC — the more useful version

> If there is a **P**artition, trade **A**vailability vs **C**onsistency; **E**lse (normal operation), trade **L**atency vs **C**onsistency.

Partitions are rare; the latency trade-off is paid on **every request**. Synchronous replication to another region before acknowledging a write is consistent but adds ~100 ms; asynchronous replication is fast but can lose or hide recent writes.

| System | PACELC |
|---|---|
| DynamoDB, Cassandra, Riak | PA / EL |
| MongoDB (default) | PA / EC-ish (primary reads) |
| Spanner, CockroachDB, VoltDB | PC / EC |
| MySQL with async replicas | Reads from replicas: EL; from primary: EC |

## How to use this in an interview

Decide consistency **per feature**, tied to business impact:

| Feature | Choice | Reasoning |
|---|---|---|
| Account balance, payments, seat booking, inventory decrement | Consistency (CP) | A wrong answer costs money or double-books |
| Likes count, view count, feed, recommendations | Availability (AP) | Stale by seconds is invisible to users |
| Username uniqueness | CP for the reservation step | Two people must not get the same name |
| Shopping cart | AP with merge (Dynamo paper) | Never refuse "add to cart"; merge on conflict |

> [!INTERVIEW] Avoid "this system is CP." Say: *"Booking a seat needs linearizable writes on that seat, so it goes through the primary with a conditional update; the seat-map view is served from replicas/cache and may lag by a second."*
