---
id: news-feed
title: Design a News Feed / Timeline (Twitter, Facebook, LinkedIn)
level: Hard
companies: Meta, Twitter/X, LinkedIn, Google, Amazon, Microsoft, ShareChat
summary: Post publishing and personalised feed generation at scale — fan-out on write vs read, the celebrity problem, ranking and caching.
---
## 1. Requirements

**Functional**
- Users create posts (text, images, video links), follow other users.
- Home feed: posts from people they follow, newest or ranked first, infinite scroll.
- Like/comment counts shown (approximate is fine).

**Non-functional**
- 300M DAU, feed loads p99 < 200 ms.
- Posts appear in followers' feeds within a few seconds (eventual consistency OK).
- Highly available for reads; writes must never be lost.

## 2. Estimates (see [[estimation]])

- Posts: 300M × 2/day ≈ 6k/s (peak ~15k/s).
- Feed reads: 300M × 20/day ≈ 60k/s (peak ~150k/s) → read-optimised design.
- Average 200 follows/followers; celebrities have 100M+ followers.

## 3. API

```http
POST /v1/posts            { text, mediaIds[] }          → 201 { postId }
GET  /v1/feed?cursor=…&limit=20                       → { items: [post…], nextCursor }
POST /v1/users/{id}/follow
```

## 4. Data model

| Data | Store | Key |
|---|---|---|
| Users, follows | Sharded SQL or graph-ish KV | `follows(follower_id, followee_id)` + reverse table `followers(followee_id, follower_id)` |
| Posts | Wide-column (Cassandra) / sharded SQL | `post_id` (Snowflake, time-sortable); `posts_by_user(user_id, post_id DESC)` |
| Feed cache | Redis | `feed:{userId}` → list of post ids (latest ~800) |
| Media | Object store + CDN | — |
| Counters | Redis + async aggregation | `likes:{postId}` |

## 5. High-level design

```mermaid
flowchart TB
  U[Client] --> GW[API gateway]
  GW --> PS[Post service]
  GW --> FS[Feed service]
  PS --> PDB[(Posts store)]
  PS --> K[[Kafka: post-created]]
  K --> FO[Fan-out workers]
  FO --> SG[(Social graph: followers)]
  FO --> FC[(Feed cache: Redis lists per user)]
  FS --> FC
  FS --> PC[(Post cache: Redis)]
  FS --> RK[Ranking service]
  PC -.miss.-> PDB
```

## 6. Deep dive — fan-out on write vs read

| | Fan-out on write (push) | Fan-out on read (pull) |
|---|---|---|
| How | On post, insert post id into every follower's feed list | On feed request, fetch recent posts of everyone you follow and merge |
| Read cost | O(1) — read precomputed list | O(follows) queries + merge |
| Write cost | O(followers) — 100M writes for a celebrity | O(1) |
| Freshness | Delay while fan-out runs | Always fresh |
| Wasted work | Feeds of inactive users | None |

**Hybrid (what Twitter/Facebook-style systems do):**
- Normal users (< ~10k followers): **push** post ids into followers' feed caches.
- Celebrities: **don't fan out**. At read time, the feed service merges the user's precomputed feed with recent posts from the few celebrities they follow (cached heavily, since millions read the same celebrity posts).
- Skip fan-out to users inactive for 30+ days; build their feed on next login (pull).

```mermaid
sequenceDiagram
  participant C as Client
  participant F as Feed service
  participant R as Redis feed:{uid}
  participant CP as Celebrity posts cache
  participant P as Post cache
  C->>F: GET /feed
  F->>R: LRANGE feed:uid 0 200
  F->>CP: recent posts of followed celebrities
  F->>F: merge by post_id (time) / rank, dedupe, filter blocked/deleted
  F->>P: MGET post bodies (hydrate)
  F-->>C: 20 items + cursor
```

## 7. Deep dive — ranking

Chronological is simplest. Ranked feeds score candidates with features (affinity with author, post age, engagement velocity, content type) using an ML model:
1. **Candidate generation** — precomputed feed + celebrity posts + recommended posts (~500 candidates).
2. **Ranking** — lightweight model scores and sorts.
3. **Re-ranking / policy** — diversity, dedupe authors, remove seen, ads insertion.

## 8. Other deep dives

- **Post storage:** Snowflake ids give time order; `posts_by_user` partitioned by user for profile timelines.
- **Hydration:** feed lists store only ids; bodies come from a post cache (`MGET`); like counts from counter cache.
- **Counters:** likes written to Redis `INCR` + Kafka event; periodically flushed to the DB. Exact counts aren't required in real time.
- **Deletes/blocks/privacy:** filter at read time (cheap) and lazily purge from feed lists.
- **Pagination:** cursor = last post id (time-sortable).
- **Media:** object storage + CDN; posts reference media ids.

## 9. Bottlenecks and failure modes

- Fan-out backlog during viral events → Kafka absorbs; feed reads still work (slightly stale). Scale workers on consumer lag.
- Redis memory: cap lists (~800 ids per user, ~8 bytes each → ~6.4 KB × 300M ≈ 2 TB across a cluster); only active users.
- Hot celebrity post bodies → in-process caches + Redis replicas.
- Feed cache loss → rebuild on demand via pull path (slower but correct).

> [!INTERVIEW] The heart of the question is the **push vs pull trade-off and the hybrid for celebrities**. Then show hydration (ids in feed, bodies from cache), async counters, and how ranking plugs in.
