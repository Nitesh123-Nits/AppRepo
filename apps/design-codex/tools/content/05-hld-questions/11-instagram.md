---
id: instagram
title: Design a Photo-Sharing App (Instagram)
level: Medium
companies: Meta, Google, Amazon, Snap, ShareChat, Microsoft
summary: Photo upload and processing, profiles, follow graph, home feed, likes/comments and stories at scale.
---
Instagram combines [[blob-storage]] (media pipeline) with [[news-feed]] (feed generation). Focus on the parts unique to photos and keep the feed summary short, pointing to the feed design.

## 1. Requirements

**Functional**
- Upload photos (and short videos) with captions; view a user's profile grid.
- Follow users; home feed of followed users' posts; like and comment.
- Stories that expire after 24 hours. Out of scope: DMs, Reels ranking details, ads.

**Non-functional**
- 500M DAU; feed p99 < 300 ms; images load fast worldwide.
- Media never lost; feed eventually consistent (seconds).

## 2. Estimates

- 100M photo uploads/day × ~2 MB original → **200 TB/day** originals; plus resized variants (~+30%).
- Feed reads ~100k/s peak; image requests far higher → CDN.

## 3. High-level design

```mermaid
flowchart TB
  APP[Mobile app] --> GW[API gateway]
  APP -->|presigned upload| RAW[(Original media bucket)]
  GW --> POST[Post service]
  GW --> FEED[Feed service]
  GW --> USER[User + graph service]
  GW --> ENG[Likes/comments service]
  RAW --> MP[Media processing: resize, formats, moderation]
  MP --> VAR[(Variants: 150px, 640px, 1080px, WebP/AVIF)]
  VAR --> CDN[CDN]
  APP --> CDN
  POST --> PDB[(Posts: Cassandra / sharded SQL)]
  POST --> K[[Kafka: post events]]
  K --> FO[Fan-out workers] --> FC[(Feed cache: Redis)]
  FEED --> FC
  ENG --> CNT[(Counters: Redis + DB)]
  K --> SRCH[Search / explore indexing]
```

## 4. Upload flow

1. App asks Post service for an upload slot → presigned URL + `mediaId`.
2. App uploads the original directly to object storage (resumable for video).
3. Storage event → processing workers: validate, strip EXIF location (privacy) unless user opted in, generate sizes and modern formats (WebP/AVIF), blurhash placeholder, moderation scan.
4. App calls `POST /posts {mediaIds, caption}` → Post service stores the post (status visible once media is READY) and emits `PostCreated` → feed fan-out, search indexing, notifications to close friends.

## 5. Data model

```text
users(user_id, username UNIQUE, bio, avatar_media_id, …)            -- sharded SQL
follows(follower_id, followee_id, created_at) + followers(followee_id, follower_id)
posts(post_id snowflake, user_id, caption, media_ids[], created_at)
posts_by_user(user_id, post_id DESC)                                  -- profile grid
likes(post_id, user_id) ; like_count:{post_id} in Redis
comments(post_id, comment_id DESC, user_id, text)
stories(user_id, story_id, media_id, expires_at)  -- TTL 24h
```

## 6. Deep dives

### Feed
Hybrid fan-out: push post ids to followers' Redis feeds for normal accounts; merge celebrity posts at read time; hydrate post bodies + media URLs from caches. Full treatment in [[news-feed]].

### Image delivery
- Client requests the variant matching screen size; URLs are content-addressed (immutable) with year-long cache headers.
- CDN in front of variants bucket; on-the-fly resizing at the edge is an alternative to pre-generating every size.
- Progressive loading with blurhash/low-res placeholder.

### Likes and counters at scale
- A viral post can get 100k likes/minute → write `likes(post_id, user_id)` (idempotent: one like per user) asynchronously; increment counters in Redis; flush aggregates to the DB periodically. Display approximate counts.
- "Did I like this?" → check a per-user recent-likes set or the likes table by `(post_id, user_id)`.

### Stories
Stored with `expires_at` (Cassandra TTL); a "stories tray" per user built from followees with active stories (precomputed + cached); media served via CDN; view lists stored per story.

### Explore / search
Hashtag and user search via Elasticsearch; Explore uses offline embeddings + candidate generation + ranking (mention, don't design in depth unless asked).

## 7. Bottlenecks

- Media storage cost → lifecycle tiers; dedupe identical uploads by hash.
- Celebrity posts → hybrid fan-out + hot-key caching.
- Counters hot keys → sharded counters (`like_count:{post}:{0..15}`).

> [!INTERVIEW] Distinguish clearly between the **media pipeline** (presigned upload → async processing → variants on CDN) and the **social layer** (posts, graph, feed, counters). Interviewers like to dig into either.
