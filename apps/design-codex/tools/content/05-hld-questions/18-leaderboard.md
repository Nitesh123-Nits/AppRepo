---
id: leaderboard
title: Design a Real-Time Gaming Leaderboard
level: Medium
companies: Amazon, Microsoft, Google, Dream11, MPL, Zynga, Riot Games
summary: Rank millions of players by score in real time, show top-k and a user's rank — Redis sorted sets and sharding.
---
## 1. Requirements

**Functional**
- Players earn points; leaderboard shows the **top 10** and **a player's own rank** with neighbours (±4 around them).
- Monthly leaderboard (resets each month); optional friends-only and regional boards.

**Non-functional**
- Real-time updates (score visible within ~1 s).
- 25M MAU, 5M DAU, ~10 games/user/day → ~500 score updates/s average, peaks ×5.
- Highly available; scores durable.

## 2. Why not SQL?

`SELECT COUNT(*) FROM scores WHERE score > :myScore` for rank is a scan over millions of rows on every request — too slow at scale (indexes help for top-k, but rank queries remain expensive and contention-heavy).

## 3. Redis sorted sets (ZSET)

A sorted set stores `member → score`, ordered by score, implemented as a hash map + **skip list** → O(log n) updates and rank queries.

| Operation | Command | Complexity |
|---|---|---|
| Add points | `ZINCRBY lb:2026-12 50 user42` | O(log n) |
| Top 10 | `ZREVRANGE lb:2026-12 0 9 WITHSCORES` | O(log n + 10) |
| My rank | `ZREVRANK lb:2026-12 user42` | O(log n) |
| Neighbours | `ZREVRANGE lb:2026-12 rank-4 rank+4` | O(log n + 9) |

Memory: 25M members × ~100 B ≈ 2.5 GB → fits in one Redis node (with replica).

## 4. High-level design

```mermaid
flowchart TB
  G[Game servers] -->|match result, signed| SS[Score service]
  SS --> DB[(Score history DB: source of truth)]
  SS --> R[(Redis sorted set: lb:month)]
  C[Clients] --> LBS[Leaderboard API]
  LBS --> R
  LBS --> PROF[(User profile cache)]
```

- **Only game servers** submit scores (never trust the client) — signed results to prevent cheating.
- Write to the durable DB (or Kafka) and update the ZSET; if Redis is lost, **rebuild** the ZSET from the DB.
- Top 10 response is cached for ~1 s (very hot key).

## 5. Ties

Equal scores: Redis orders ties lexicographically by member. For "first to reach wins", encode time into the score: `score × 10^10 + (MAX_TS − achievedAtSeconds)` (fits in a double's 53-bit mantissa if bounded), or store a secondary tiebreak table.

## 6. Scaling beyond one node

At 500M players, or very high write rates:

| Approach | How | Trade-off |
|---|---|---|
| **Fixed score-range partitions** | Shard 1: 0–100 pts, shard 2: 101–200 … ; a player moves shards as score crosses ranges | Rank = count in higher shards (cached) + rank within own shard; top-k from top shard. Needs balanced ranges |
| Hash partitioning by user | Each shard has a ZSET subset | Top-k needs scatter-gather of each shard's top-k and merge (fine); exact global rank is expensive → approximate rank |
| Approximate rank | Percentile buckets / histograms | "You're in the top 3%" — users rarely need exact rank at position 3,456,789 |

## 7. Other features

- **Monthly reset:** new key per month (`lb:2027-01`); old ones expire after archival.
- **Friends leaderboard:** fetch friends' scores (`ZMSCORE`) and sort client/server side; small sets.
- **Regional:** one ZSET per region in addition to global.

> [!INTERVIEW] Lead with **Redis sorted sets (skip list) and the exact commands**, justify against SQL rank queries, then cover **durability/rebuild, anti-cheat (server-side scores), ties, and sharding by score range**.
