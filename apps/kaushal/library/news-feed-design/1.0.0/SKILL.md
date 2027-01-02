---
name: news-feed-design
description: "Designs social news feeds - fan-out on write versus read, hybrid handling of large accounts, feed storage, ranking, cursor pagination, deletion and blocking. Use when building a timeline, activity feed or follower feed, or preparing a news feed system design."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# News Feed Architecture

## Purpose

Show each person a fresh, correct feed in well under a second, while a post from one popular account reaches millions.

## Scope

Covers feed creation, storage and reading. Recommendation models are out of scope.

## When to use

- Building a timeline of followed accounts or an activity feed.

## When not to use

- Under about ten thousand users. One indexed SQL query over followed accounts is enough.

## Prerequisites

- Followers per account (median and largest), posts per day, and reads per write.

## Core principles

- Reads far outnumber writes, so do work at write time until a single write becomes too expensive.
- The feed is a derived view. You must be able to rebuild it.
- Privacy is checked when reading, because it can change after writing.

## Mandatory engineering rules

1. Store posts once, and store only ids and sort keys in feeds.
2. Fan out on write for normal accounts, and read at request time for accounts above a follower limit (for example 10,000). Merge the two when reading.
3. Do fan-out in a queue, in batches, and make each insert idempotent.
4. Skip followers who have been inactive for weeks. Build their feed when they return.
5. Cap each stored feed (for example 800 entries), and fall back to the database for older items.
6. Page with a cursor of sort key and post id. Offsets repeat or skip items when new posts arrive.
7. Check blocks, privacy and deletion when reading, and treat the stored feed as a list of candidates.
8. Delete by marking the post, and clean feeds lazily.
9. Use ids that sort by time (Snowflake or UUIDv7).
10. Show an author their own post at once, by adding it on the client or reading their own posts directly.

## Recommended implementation patterns

- Redis sorted set per user: score is the time-ordered id, member is the post id.
- A separate ranking step over a few hundred candidates, with the time order as fallback.
- Counters for likes written in batches, and approximate on screen.

## Project structure

```
feed/
├── FanOutWorker.java
├── FeedStore.java          # sorted sets
├── FeedReader.java         # merge, filter, load posts
└── FeedRebuilder.java
```

## Naming conventions

- Keys: `feed:{userId}`. Call the large accounts `pull accounts` in code and documents.

## Security requirements

- Apply visibility rules on the server. Never send hidden items for the client to hide.
- Rate limit posting and following.

## Performance considerations

- Load posts of a page with one batch call (`MGET` or `IN`), never one by one.
- Target: one feed read, one batch for posts and one for authors.
- Estimate fan-out: posts per day × average followers = inserts per day.

## Testing requirements

- Publish with followers on both sides of the limit, and check that the post appears once.
- Insert new posts between two pages: nothing repeats or is missing.
- Block an author: their posts disappear on the next read.
- Delete a feed and rebuild it.

## Anti-patterns

- Copying the whole post into each feed.
- Fan-out inside the request that publishes the post.
- Joining posts and follows for a user who follows 5,000 accounts, on every scroll.

## Code examples

- [`examples/FeedMerge.java`](examples/FeedMerge.java): Merges the stored feed with posts of large accounts, in stable order without duplicates.

## Implementation checklist

- [ ] The fan-out limit is based on measured follower counts.
- [ ] Feeds hold ids only and have a size cap.
- [ ] Visibility is checked at read time.
- [ ] Paging is stable while new posts arrive.
- [ ] A feed can be rebuilt from source data.

## Definition of Done

- The 99th percentile read meets its target with the largest account posting.
- Blocked, private and deleted posts never appear, shown by tests.

## References

- [Redis sorted sets](https://redis.io/docs/latest/develop/data-types/sorted-sets/)
