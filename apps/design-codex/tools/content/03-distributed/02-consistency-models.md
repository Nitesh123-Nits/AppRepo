---
id: consistency-models
title: Consistency Models
summary: Linearizability, sequential, causal, eventual, and the session guarantees (read-your-writes, monotonic reads) users actually notice.
---
"Consistency" means different things in ACID and in distributed systems. In replication, a **consistency model** is a contract about **which values a read may return** given the writes that happened.

## From strongest to weakest

| Model | Guarantee | Cost | Example |
|---|---|---|---|
| **Linearizability** (strong) | Behaves like a single copy; once a write completes, every later read (by anyone) sees it | Coordination on every op; unavailable under partition | etcd, ZooKeeper writes, Spanner, single-leader reads from leader |
| **Sequential** | All nodes see operations in the same order, consistent with each client's program order — but not necessarily real-time | Still needs ordering | — |
| **Causal** | Operations that are causally related are seen in order by everyone; concurrent ones may differ | Track dependencies (vector clocks) | Comment shown after the post it replies to |
| **Eventual** | If writes stop, replicas converge eventually | Cheapest, highest availability | DNS, Cassandra `ONE`, async replicas |

## Session guarantees (client-centric)

These are weaker than linearizability but fix what users actually see as bugs:

| Guarantee | Bug it prevents | How to implement |
|---|---|---|
| **Read-your-writes** | "I updated my profile, refreshed, and saw the old one" | Read from leader for a short time after a write; or route by user to a replica that has caught up to the user's last write LSN/timestamp |
| **Monotonic reads** | "The comment appeared, then disappeared on refresh" | Pin a user to one replica (hash user id), or track last-seen version |
| **Monotonic writes** | Writes by one client applied out of order | Order writes per session |
| **Writes-follow-reads** | Reply stored before the post it replies to | Causal tracking |

```mermaid
sequenceDiagram
  participant U as User
  participant L as Leader
  participant F as Follower (lagging)
  U->>L: UPDATE bio = "new"
  L-->>U: OK (LSN 1042)
  L--)F: replicate (async, arrives later)
  U->>F: GET profile (sends minLSN=1042)
  F-->>U: wait / redirect to leader until applied LSN ≥ 1042
```

## Strong vs eventual — how to choose

- **Need linearizability:** uniqueness constraints, leader election, locks, account balances, inventory counts that can't go negative, booking a specific seat.
- **Eventual is fine:** social counters, feeds, search indexes, analytics, recommendation results, cached profiles.
- **In between:** most user-facing reads want **read-your-writes + monotonic reads**, which are cheap to add on top of eventual replication.

## Conflict resolution under eventual consistency

When replicas accept concurrent writes (multi-leader, leaderless), they must converge:

1. **Last-write-wins (LWW)** by timestamp — simple, **silently loses** concurrent updates and depends on clocks.
2. **Version vectors / vector clocks** detect concurrency; the app merges siblings (Dynamo shopping cart: union of items).
3. **CRDTs** (conflict-free replicated data types): G-counters, PN-counters, OR-sets, sequence CRDTs for text — merge automatically and deterministically. Used in Redis Enterprise active-active, Riak, collaborative editors.
4. **Application-level** rules (e.g. "highest bid wins", "cancel beats confirm").

> [!KEY] Strong consistency is a property you *pay for per operation*. Spend it only where a stale or conflicting read would be a correctness bug, and give everything else session guarantees.
