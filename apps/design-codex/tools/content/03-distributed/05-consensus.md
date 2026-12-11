---
id: consensus
title: Consensus, Leader Election and Coordination (Raft, Paxos, ZooKeeper, etcd)
summary: How a cluster agrees on one value or one leader despite failures, and how to use coordination services correctly.
---
**Consensus** = getting a group of nodes to agree on a value (or an ordered log of values) such that the decision is final, even if some nodes crash or messages are delayed. It underpins leader election, distributed locks, configuration, membership and replicated state machines.

## Properties

- **Agreement:** all non-faulty nodes decide the same value.
- **Validity:** the decided value was proposed by some node.
- **Termination:** non-faulty nodes eventually decide (FLP says this can't be guaranteed in a fully asynchronous system with even one crash — real systems use timeouts to make progress in practice).

A cluster of **2f + 1** nodes tolerates **f** crash failures (3 nodes → 1 failure, 5 → 2). This is why coordination clusters have odd sizes.

## Raft in five minutes

Raft splits consensus into **leader election**, **log replication**, and **safety**.

```mermaid
stateDiagram-v2
  [*] --> Follower
  Follower --> Candidate: election timeout (no heartbeat)
  Candidate --> Leader: votes from majority
  Candidate --> Follower: sees leader with ≥ term
  Candidate --> Candidate: split vote, new term
  Leader --> Follower: sees higher term
```

1. Time is divided into **terms** (monotonic numbers). Each term has at most one leader.
2. Followers that don't hear heartbeats within a **randomised election timeout** (e.g. 150–300 ms) become candidates, increment the term, and request votes. A node votes once per term, only for candidates whose log is at least as up-to-date as its own.
3. The leader appends client commands to its log and sends `AppendEntries` to followers. An entry is **committed** once stored on a **majority**; then it's applied to the state machine and the client gets a response.
4. A new leader always has all committed entries (the voting rule guarantees it), and it forces followers' logs to match its own.

```mermaid
sequenceDiagram
  participant C as Client
  participant L as Leader
  participant F1 as Follower 1
  participant F2 as Follower 2
  C->>L: SET x=5
  L->>L: append to log (index 7, term 3)
  par replicate
    L->>F1: AppendEntries(7)
    L->>F2: AppendEntries(7)
  end
  F1-->>L: ack
  Note over L: majority (L + F1) → committed
  L->>L: apply to state machine
  L-->>C: OK
  F2-->>L: ack (late, still fine)
```

**Paxos** solves the same problem (proposers, acceptors, learners; prepare/promise, accept/accepted). Multi-Paxos with a stable leader is essentially what Raft formalises in a more understandable way. Google Chubby and Spanner use Paxos; etcd, Consul, CockroachDB, TiKV and Kafka KRaft use Raft; ZooKeeper uses ZAB (similar).

## Coordination services

ZooKeeper, etcd and Consul expose consensus as a small, strongly consistent key-value store with **watches**, **leases / ephemeral nodes**, and **compare-and-swap**. Use them for:

| Use | How |
|---|---|
| Leader election | Create an ephemeral sequential node; lowest sequence = leader; others watch their predecessor (ZooKeeper). etcd: campaign with a lease |
| Distributed lock | Same mechanism + **fencing token** (zxid/revision) — see [[distributed-locking]] |
| Service discovery / config | Services register with a lease; clients watch for changes |
| Cluster membership & partition assignment | Kafka (historically), HBase, Solr |

> [!WARN] Keep coordination stores **small and low-write**: metadata, leases and config — not application data or high-QPS counters. Every write goes through consensus.

## Leader election without a coordination service

- **Database lease row:** `UPDATE leader SET owner=?, expires_at=now()+15s WHERE expires_at < now() OR owner=?` — simple for cron-style singleton jobs (ShedLock in Spring does exactly this).
- **Kubernetes Lease objects** (`coordination.k8s.io`), which are backed by etcd.

Whatever the mechanism, a leader can be paused (GC, VM freeze) past its lease and not know it. Protect side effects with **fencing tokens / epoch numbers** that downstream systems check.

> [!INTERVIEW] If asked "how do you ensure only one instance runs the scheduler?", answer: *"Leader election via a lease (etcd/ZooKeeper/K8s Lease or ShedLock on the DB), with a fencing token on writes so a paused old leader can't corrupt state."*
