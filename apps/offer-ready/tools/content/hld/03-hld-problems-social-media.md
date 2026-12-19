title: HLD Problems: Social, Messaging and Media
blurb: WhatsApp, Slack-style chat, Instagram, Twitter/X, news feed, YouTube and Netflix, each answered with the full HLD framework and diagrams.
group: System Design Problems

> [!NOTE] Every design follows the [[hld-framework|HLD framework]]. These systems share three recurring deep dives: **real-time delivery** (WebSockets and presence), **fan-out** (push vs pull timelines) and **media delivery** (object storage, transcoding, CDN). Learn them once and reuse them.

## Design WhatsApp
id: hld-whatsapp
level: Hard
time: 50
type: design
tags: hld, whatsapp, messaging, websockets, delivery receipts, e2e encryption, presence, cassandra
related: hld-chat-application, hld-notification-system, cassandra

### Quick
Clients keep a **persistent WebSocket/TCP connection** to a **chat gateway**; a **session registry** (Redis) maps user → gateway. On send, the gateway forwards to the **message service**, which assigns a per-conversation sequence number, **persists** the message (Cassandra, partitioned by conversation) and routes it to the recipient's gateway, or to an **offline inbox + push notification**. Receipts (sent ✓, delivered ✓✓, read) flow back as small messages. **Group messages** fan out per member. **End-to-end encryption** means servers store and route only ciphertext.

### Problem
Design a mobile messaging app for 1:1 and group chats with near-instant delivery, offline delivery, receipts, online presence and media sharing, at billions of messages per day.

### Clarifying questions
- Features? *1:1 chat, groups up to 1,024, receipts, last seen/online, media. Calls and payments out of scope.*
- Scale? *500M DAU, ~40 messages per user per day.*
- Message retention? *Messages are deleted from servers after delivery (WhatsApp-style) or kept for multi-device sync; assume kept for 30 days for multi-device.*
- Encryption? *End-to-end.*

### Functional requirements
- Send/receive 1:1 and group text messages in order per conversation.
- Delivery to offline users when they reconnect; push notification while offline.
- Sent/delivered/read receipts; online/last-seen presence.
- Send images/videos/documents.

### Non-functional requirements
- Low latency (< 200 ms end-to-end when both online); messages never lost; ordered per conversation.
- Highly available; scales to tens of millions of concurrent connections.
- Privacy: servers can't read content.

### Capacity estimation
- Messages: 500M × 40 = **20B/day ≈ 230K/s** average, peak ~700K/s.
- Concurrent connections: ~30% of DAU online at peak → **150M connections**; ~100K–500K connections per gateway server → **300–1,500 gateway servers**.
- Storage: 20B × 100 bytes ≈ **2 TB/day** of text metadata/ciphertext; with 30-day retention ≈ 60 TB (×3 replicas). Media goes to object storage: 5% of messages × 200 KB ≈ 200 TB/day.

### API design
Over the persistent connection (binary protocol, e.g. protobuf frames):
- `send {clientMsgId, conversationId, ciphertext, type}` → `ack {serverMsgId, seq, ts}`
- server push: `message {...}`, `receipt {msgId, status}`, `presence {userId, online|lastSeen}`
- `sync {conversationId, afterSeq}` on reconnect.
HTTP: `POST /media` (presigned upload URL), `GET /keys/{userId}` (public key bundles for E2E).

### Data model
- **messages** (Cassandra/ScyllaDB): partition key `conversation_id`, clustering key `seq` (descending) → `msg_id, sender, ciphertext, type, media_ref, ts`. One partition per conversation keeps a chat's history together and ordered.
- **inbox / undelivered** per user: `user_id → [conversation_id, seq]` pointers for offline delivery.
- **conversations / group membership**: `conversation_id → members`; `user_id → conversations`.
- **session registry** (Redis): `user_id → gateway_id, device_id, last_seen`.
- **receipts**: per message per recipient status (small, often stored as the highest delivered/read seq per user per conversation instead of per message).

### High-level architecture
```mermaid
flowchart LR
    A[Phone A] <-->|WebSocket| GW1[Chat gateway 1]
    B[Phone B] <-->|WebSocket| GW2[Chat gateway 2]
    GW1 --> MS[Message service]
    GW2 --> MS
    MS --> SR[(Session registry<br/>Redis)]
    MS --> DB[(Messages store<br/>Cassandra by conversation)]
    MS --> GRP[(Groups / membership)]
    MS -->|route to recipient gateway| GW2
    MS --> PN[Push notification service] --> APNS[APNs / FCM]
    MS --> PR[Presence service]
    A -->|presigned upload| S3[(Object storage)]
    S3 --> CDN[CDN] --> B
    KS[Key server<br/>public key bundles] --- A
```

**Components**
- **Chat gateways**: hold connections, authenticate devices, translate frames; stateless apart from live sockets.
- **Message service**: validates, sequences, persists, routes, handles receipts and sync.
- **Session registry**: where each user is connected right now.
- **Push service**: wakes offline devices via APNs/FCM (payload without message content, or encrypted).
- **Presence service**: heartbeats → online/last-seen, fanned out only to interested contacts.
- **Media**: uploaded encrypted to object storage; the message carries a reference and decryption key.

### Request flows
```mermaid
sequenceDiagram
    participant A as Phone A
    participant G1 as Gateway 1
    participant M as Message service
    participant D as Cassandra
    participant R as Session registry
    participant G2 as Gateway 2
    participant B as Phone B
    A->>G1: send{clientMsgId, conv, ciphertext}
    G1->>M: forward
    M->>M: seq = next(conv) (dedupe by clientMsgId)
    M->>D: write message (conv, seq)
    M-->>A: ack ✓ (sent)
    M->>R: where is B?
    alt B online
        R-->>M: gateway 2
        M->>G2: deliver
        G2->>B: message
        B-->>M: delivered receipt
        M-->>A: ✓✓
    else B offline
        M->>M: add to B's inbox
        M->>M: push notification via APNs/FCM
    end
```

### Deep dives
**1. Connections at scale**: each gateway holds hundreds of thousands of mostly idle sockets (event-loop servers, tuned file descriptors, small per-connection memory). Clients reconnect to any gateway via the load balancer; the registry is updated on connect. Heartbeats detect dead connections.

**2. Ordering and exactly-once display**: the server assigns a monotonically increasing `seq` per conversation (an atomic counter in the partition owner or a lightweight sequencer). Clients sort by seq and dedupe by `msg_id`, so retries after timeouts don't show duplicates. Delivery is at-least-once; display is effectively once.

**3. Offline delivery and sync**: undelivered pointers per user; on reconnect, the client sends its last seen seq per conversation and the server streams missing messages. Messages can be deleted from the server after all recipients' devices acknowledge (if retention is "until delivered").

**4. Groups**: for a group of N, the message is stored once (per conversation) and delivered to N members' gateways. Large groups cap N (e.g. 1,024) so fan-out stays bounded. With E2E encryption, the sender encrypts the message key for each member device (Signal "sender keys" optimise this).

**5. Presence**: don't broadcast every online/offline change to all contacts; publish to contacts who currently have the chat open or recently asked, and batch updates. Last seen is written lazily.

### Design patterns and why
| Pattern | Where | Why |
|---|---|---|
| Persistent connections + gateway tier | Real-time delivery | Server push without polling; gateways scale independently of logic. |
| Store-and-forward | Message service + inbox | Messages survive offline recipients and crashes. |
| Partition by conversation (wide-column) | Message storage | Ordered history per chat in one partition; massive write throughput. |
| Idempotent client message ids | Send path | Retries don't duplicate messages. |
| Pub/sub routing via registry | Gateway lookup | Any gateway can deliver to any user. |

### Scaling and caching
- Gateways scale by connection count; message services scale by throughput; Cassandra by adding nodes.
- Hot group conversations (busy groups) can split delivery across workers.
- Regional deployments: users connect to the nearest region; cross-region routing for conversations spanning regions.

### Failure scenarios
- **Gateway crash** → clients reconnect elsewhere and sync from their last seq; nothing lost because messages were persisted before the sender's ack.
- **Message service node down** → requests retried on another instance; clientMsgId dedupe.
- **Cassandra node down** → replication factor 3 with quorum writes keeps serving.
- **Push provider delays** → messages still sync when the app opens.

### Trade-offs
- Ack after persistence (durable, slightly slower) vs ack on receipt (faster, risk of loss): choose durability.
- Per-message receipts (precise, heavy) vs "highest read seq" per user (cheap, same UX).
- Server-side search impossible with E2E encryption: search happens on device.

### How to present it in the interview
1. Scope features; note E2E encryption early (it limits server features).
2. Estimates: 230K msg/s, 150M connections.
3. Architecture: gateways, registry, message service, store, push.
4. Walk online and offline delivery with receipts.
5. Deep dives: ordering/dedupe, groups, presence, reconnect sync.

### Follow-ups
- Multi-device? Each device has its own keys and connection; messages are encrypted per device and synced to each.
- How do you deliver within a region-partitioned deployment? The registry is global (or replicated); the message service forwards to the region holding the recipient's connection.

## Design a Chat Application (Slack-style team messaging)
id: hld-chat-application
level: Hard
time: 45
type: design
tags: hld, chat, slack, channels, websockets, pub sub, search, workspaces
related: hld-whatsapp, kafka-fundamentals, hld-search-autocomplete

### Quick
Users belong to **workspaces** with **channels**. Clients keep a **WebSocket** to a gateway that subscribes to the channels the user is in. A message is written to the **message store** (partitioned by channel), then published on a **pub/sub bus** (Redis pub/sub/Kafka) to every gateway with subscribers for that channel, which push it to connected clients. Messages are **searchable** (indexed asynchronously into Elasticsearch), and unread counts, threads, mentions and notifications are derived from the same event stream.

### Problem
Design team messaging like Slack: workspaces, public/private channels, direct messages, threads, mentions, unread counts and full-text search across history.

### Clarifying questions
- Scale? *10M DAU across 500K workspaces; largest workspaces have 100K members and channels with 50K members.*
- History? *Kept forever, searchable.*
- Features? *Channels, DMs, threads, reactions, mentions, file sharing, search. Calls out of scope.*

### Functional requirements
- Send/receive messages in channels and DMs in real time; threads and reactions.
- Unread counts and mention notifications.
- Search messages and files the user can access.

### Non-functional requirements
- Delivery < 500 ms; history durable forever.
- Strict access control (private channels, workspace isolation).
- Large channels shouldn't overload the system.

### Capacity estimation
- 10M DAU × 100 messages read-or-sent… sends ≈ 10M × 20 = **200M messages/day ≈ 2,300/s**, peak ~10K/s.
- Deliveries: average channel ~50 online members → ~100K–500K pushes/s.
- Storage: 200M × 1 KB ≈ 200 GB/day ≈ 73 TB/year (plus search index of similar size).

### API design
- WebSocket events: `message.new`, `message.edited`, `reaction.added`, `typing`, `presence`.
- `POST /v1/channels/{id}/messages {clientMsgId, text, threadTs?}`
- `GET /v1/channels/{id}/messages?before=ts&limit=50`
- `GET /v1/search?q=...&in=channel&from=user`
- `POST /v1/channels/{id}/read {lastReadTs}`

### Data model
- **messages** (Cassandra/Vitess-sharded MySQL): partition `(workspace_id, channel_id)`, clustering by `ts` → `msg_id, author, text, thread_ts, edited, reactions`.
- **channels**, **memberships** (`channel_id → members`, `user_id → channels`), **workspaces** in a relational store (sharded by workspace).
- **read state**: `(user_id, channel_id) → last_read_ts` (Redis + periodic persistence).
- **search index**: Elasticsearch, index per workspace group, documents with ACL fields.

### High-level architecture
```mermaid
flowchart LR
    C1[Client] <-->|WebSocket| GW[Gateway fleet]
    C2[Client] <-->|WebSocket| GW
    C1 -->|REST| API[API service]
    API --> AUTH[Authz: membership checks]
    API --> MS[(Message store<br/>by workspace+channel)]
    API --> BUS[[Pub/sub bus<br/>channel topics]]
    BUS --> GW
    BUS --> K[[Kafka: message events]]
    K --> IDX[Search indexer] --> ES[(Elasticsearch)]
    K --> NT[Notification service<br/>mentions, DMs, push/email]
    K --> UC[Unread counter service] --> RS[(Redis read state)]
    API --> ES
    API --> META[(Workspaces, channels,<br/>memberships DB)]
    C1 -->|files| S3[(Object storage + CDN)]
```

**Components**
- **Gateways**: maintain sockets; subscribe to bus topics for the channels their connected users belong to.
- **API service**: writes messages after authorisation, publishes events.
- **Pub/sub bus**: low-latency fan-out to gateways (only gateways with interested users subscribe).
- **Kafka**: durable event stream for indexing, notifications and counters.
- **Search**: async indexing; queries filtered by the user's channel memberships.

### Request flows
```mermaid
sequenceDiagram
    participant U as User A
    participant API as API service
    participant DB as Message store
    participant BUS as Pub/sub bus
    participant GW as Gateways
    participant V as Users in channel
    participant K as Kafka
    U->>API: POST message to #payments
    API->>API: check membership, dedupe clientMsgId
    API->>DB: insert (workspace, channel, ts)
    API->>BUS: publish channel:#payments
    API->>K: MessagePosted event
    API-->>U: 200 {ts}
    BUS->>GW: deliver to gateways subscribed to #payments
    GW->>V: message.new
    K-->>K: indexer, mentions → notifications, unread counters
```

### Deep dives
**1. Fan-out to large channels**: instead of looking up 50K members per message, gateways subscribe to channel topics for the users they host. A message to #general is published once; each gateway pushes it to its local subscribers. Only connected users get pushes; others see it on their next fetch.

**2. Unread counts and mentions**: counts are `messages after last_read_ts`; computing that with a range count per channel is cheap with the clustering key. Badge totals are cached in Redis and updated from the event stream. Mentions trigger notifications respecting user settings.

**3. Search with access control**: index messages with `workspace_id` and `channel_id`; at query time filter by the user's accessible channels (a terms filter, cached). Private channel membership changes update the cached filter. Index per workspace group so a big customer can't slow others.

**4. Multi-tenancy**: shard by workspace (Slack moved to Vitess with workspace-based sharding). Very large enterprise workspaces get dedicated shards.

### Design patterns and why
| Pattern | Where | Why |
|---|---|---|
| Pub/sub with topic per channel | Real-time fan-out | Publish once regardless of channel size. |
| Event-driven side effects (Kafka) | Search, notifications, counters | Message write path stays fast; consumers scale independently. |
| CQRS | Elasticsearch read model for search | Full-text search needs a different data structure than the message store. |
| Tenant-based sharding | Workspace partitioning | Isolation and scalability per customer. |
| Idempotent writes | clientMsgId | Retries don't duplicate messages. |

### Scaling and caching
- Cache channel memberships and user permissions in Redis.
- Gateways scale by connections; bus partitions by channel id hash.
- History pagination by timestamp cursor, recent pages cached.

### Failure scenarios
- **Gateway loss** → reconnect and fetch messages since last seen ts.
- **Bus outage** → clients fall back to polling recent messages; Kafka still drives indexing.
- **Search lag** → newest messages appear in search a bit later.

### Trade-offs
- Push only to connected users (cheap) vs guaranteed delivery to all devices (handled by fetch-on-open + push notifications).
- Search freshness (seconds) vs write latency.

### How to present it in the interview
1. Requirements; highlight big channels and search.
2. Architecture with gateways, bus, store, Kafka consumers.
3. Walk a message post.
4. Deep dives: big-channel fan-out, unread counts, search ACLs, tenancy.

### Follow-ups
- Message edits and deletes? Update in place (by channel + ts), publish an edit event, re-index.
- Threads? Messages with `thread_ts` pointing to the parent; a thread view queries by parent; reply counts updated asynchronously.

## Design Instagram
id: hld-instagram
level: Hard
time: 50
type: design
tags: hld, instagram, photo sharing, feed, cdn, fan-out, media pipeline
related: hld-news-feed, hld-file-upload-service, cdn

### Quick
**Uploads**: the client uploads the photo directly to **object storage** via a presigned URL; a **media pipeline** creates resized versions and the post metadata is saved (sharded by user). **Feed**: a **hybrid fan-out**: for normal users, new post ids are **pushed** into followers' precomputed feed lists (Redis/Cassandra); posts by celebrities are **pulled** at read time and merged. Media is served by a **CDN**; likes/comments are counted asynchronously; the graph (followers) lives in its own service.

### Problem
Users post photos/videos with captions, follow other users, and scroll a feed of posts from people they follow, with likes and comments.

### Clarifying questions
- Scale? *500M DAU; 100M uploads/day; average user follows 200 accounts; celebrities have 100M+ followers.*
- Feed ranking? *Start reverse-chronological, mention ranking.*
- Stories, reels, DMs, search? *Out of scope; maybe mention.*

### Functional requirements
- Upload a photo/video with caption; follow/unfollow; view home feed; like and comment; view a profile.

### Non-functional requirements
- Feed load < 300 ms; media loads fast worldwide.
- Uploads durable; feed can be eventually consistent (seconds).
- Read-heavy: optimise reads.

### Capacity estimation
- Uploads: 100M/day ≈ **1,200/s**, peak ~3,500/s.
- Feed reads: 500M × 10 opens ≈ 5B/day ≈ **58K/s**, peak ~150K/s.
- Media: 100M × 2 MB (original + versions) ≈ **200 TB/day** → object storage, CDN egress dominant.
- Fan-out: 1,200 posts/s × 200 followers ≈ **240K feed inserts/s** (excluding celebrities).

### API design
- `POST /v1/media/upload-url` → `{uploadUrl, mediaId}`; client PUTs to object storage.
- `POST /v1/posts {mediaIds[], caption}` → `{postId}`
- `GET /v1/feed?cursor=…&limit=20`
- `POST /v1/posts/{id}/likes`, `POST /v1/posts/{id}/comments`
- `POST /v1/users/{id}/follow`

### Data model
- **posts** (sharded by `author_id`, e.g. PostgreSQL shards or Cassandra): `post_id (time-sortable Snowflake id), author_id, caption, media_refs, created_at`.
- **follows** (graph store / sharded table, both directions): `follower_id → followee_id` and reverse.
- **feed** (Redis lists or Cassandra): `user_id → [post_id…]` capped at ~500 recent ids.
- **likes**: `(post_id, user_id)` sharded by post; **counters** in Redis/Cassandra counters.
- **comments**: partitioned by `post_id`, ordered by time.
- **media**: object storage keys per size version.

### High-level architecture
```mermaid
flowchart LR
    App[Mobile app] -->|1 presigned PUT| S3[(Object storage)]
    S3 -->|object created| MP[Media pipeline<br/>resize, transcode, moderate]
    MP --> S3
    App -->|2 create post| API[API gateway]
    API --> PS[Post service] --> PDB[(Posts DB<br/>sharded by author)]
    PS --> K[[Kafka: PostCreated]]
    K --> FO[Fan-out workers]
    FO --> GS[Graph service<br/>followers]
    FO --> FC[(Feed cache<br/>per-user post id lists)]
    API --> FS[Feed service]
    FS --> FC
    FS --> CEL[Celebrity posts<br/>pulled at read time]
    FS --> PDB
    FS --> RK[Ranking service]
    App -->|images| CDN[CDN] --> S3
    API --> ENG[Likes / comments service] --> EDB[(Engagement store + counters)]
```

**Components**
- **Media pipeline**: triggered by upload events; generates thumbnails and sizes, transcodes video, runs moderation; marks media ready.
- **Post service**: stores metadata, emits `PostCreated`.
- **Fan-out workers**: push post ids into followers' feed lists (skip celebrities).
- **Feed service**: reads the user's precomputed list, merges recent celebrity posts, hydrates post details (cache), ranks.
- **Graph service**: follower/followee lists with pagination.
- **Engagement service**: likes, comments, counts (sharded, cached).

### Request flows
```mermaid
sequenceDiagram
    participant U as User
    participant API as API
    participant P as Post service
    participant K as Kafka
    participant F as Fan-out worker
    participant G as Graph service
    participant FC as Feed cache
    U->>API: POST /posts {mediaId, caption}
    API->>P: create post
    P->>K: PostCreated(author 7, post 991)
    P-->>U: 201
    K->>F: consume
    F->>G: followers of 7 (paged)
    loop each batch of followers
        F->>FC: LPUSH feed:{follower} 991, LTRIM 0 499
    end
```

```mermaid
sequenceDiagram
    participant U as User 42
    participant FS as Feed service
    participant FC as Feed cache
    participant CP as Celebrity posts
    participant PC as Post cache
    U->>FS: GET /feed
    FS->>FC: LRANGE feed:42 0 100
    FS->>CP: recent posts of celebrities 42 follows
    FS->>FS: merge + rank, take 20
    FS->>PC: multi-get post details + counts
    FS-->>U: 20 posts + next cursor
```

### Deep dives
**1. Fan-out on write vs read (the key decision)**
| Approach | How | Good | Bad |
|---|---|---|---|
| Push (fan-out on write) | Insert post id into every follower's feed | Very fast reads | Celebrity posts → 100M inserts; wasted work for inactive followers |
| Pull (fan-out on read) | Build feed at read time from followees' recent posts | No write amplification | Slow reads: query hundreds of followees each time |
| **Hybrid** (chosen) | Push for normal accounts, pull for celebrities (> ~100K followers), skip inactive users | Fast reads, bounded writes | More complex merge logic |

**2. Media at scale**: never stream uploads through app servers. Presigned direct uploads, multiple renditions (thumbnail, 640px, 1080px), WebP/AVIF formats, and CDN delivery with immutable URLs. Video uses adaptive bitrate (HLS).

**3. Counters**: likes on viral posts are hot writes. Store individual likes for "did I like it?" and maintain counts in sharded counters (Redis INCR, periodically persisted), displaying approximate counts for huge numbers.

**4. Ids**: Snowflake-style 64-bit ids (timestamp + shard + sequence) are time-sortable, so feeds sort by id and posts are routed to shards without a lookup.

### Design patterns and why
| Pattern | Where | Why |
|---|---|---|
| Hybrid fan-out (push + pull) | Feed generation | Balances read latency against celebrity write amplification. |
| Event-driven pipeline | PostCreated → fan-out, media processing | Upload path stays fast; heavy work async. |
| Presigned direct upload + CDN | Media | Servers don't proxy bytes; global low-latency delivery. |
| Sharding by user/author | Posts, feeds | Even distribution, locality per user. |
| Cache-aside for hydration | Post details, counts | Feed shows 20 posts needing details fast. |

### Scaling and caching
- Feed cache in Redis for active users only (rebuild on demand for returning inactive users).
- Post and profile caches; CDN for all media.
- Fan-out workers scale with Kafka partitions.

### Failure scenarios
- **Fan-out lag** → posts appear in feeds later; the author's own feed shows the post immediately (read-your-writes).
- **Feed cache loss** → rebuild via pull for the affected users.
- **Media pipeline backlog** → post shows "processing"; prioritise thumbnails.

### Trade-offs
- Hybrid fan-out complexity vs pure approaches' failure modes.
- Eventual consistency of feeds and counts vs write cost.
- Storage cost of multiple renditions vs bandwidth and UX.

### How to present it in the interview
1. Requirements and numbers (read-heavy, celebrity problem).
2. Upload flow (presigned + pipeline).
3. Feed: compare push/pull, choose hybrid, walk both flows.
4. Counters, ids, caching.
5. Failures and trade-offs.

### Follow-ups
- Ranked feed? Candidate generation (the merged list) + a ranking model scoring engagement probability, with a feature store.
- Unfollow? Remove the followee's posts lazily at read time (filter by current follow set) rather than rewriting feeds.

## Design Twitter / X
id: hld-twitter
level: Hard
time: 50
type: design
tags: hld, twitter, timeline, fan-out, search, trends, snowflake ids
related: hld-news-feed, hld-instagram, hld-search-autocomplete

### Quick
Tweets are short text stored by **tweet id** (Snowflake, time-sortable) and sharded. The **home timeline** uses **hybrid fan-out**: tweets from normal users are pushed into followers' **timeline caches** (Redis lists of tweet ids), while tweets from accounts with huge followings are **merged at read time**. **Search** is a separate near-real-time inverted index fed from a Kafka stream; **trends** come from a streaming job counting hashtags/terms over sliding windows. The read path is optimised because reads outnumber writes by ~100×.

### Problem
Users post short messages (tweets), follow other users, and read a home timeline of tweets from people they follow; they can like, retweet, reply and search, and see trending topics.

### Clarifying questions
- Scale? *300M DAU, 500M tweets/day, average 200 followees, some accounts with 100M+ followers.*
- Timeline: chronological or ranked? *Chronological first, ranking as an extension.*
- Edits and deletes? *Deletes yes; edits within a short window.*

### Functional requirements
- Post a tweet (text, optional media), reply, retweet, like.
- Home timeline and user timeline.
- Search tweets; trending topics.

### Non-functional requirements
- Timeline p99 < 200 ms; tweets visible to followers within ~5 seconds.
- Highly available; eventual consistency acceptable for timelines and counts.

### Capacity estimation
- Writes: 500M/day ≈ **6K tweets/s**, peak ~20K/s (live events).
- Timeline reads: 300M × 20 refreshes ≈ 6B/day ≈ **70K/s**, peak 200K/s.
- Fan-out: 6K/s × 200 followers ≈ **1.2M timeline inserts/s** (minus celebrities, inactive users).
- Storage: 500M × ~300 bytes ≈ 150 GB/day text + metadata ≈ 55 TB/year; media separate.
- Timeline cache: 300M active × 800 ids × 8 bytes ≈ **2 TB** of Redis (cluster).

### API design
- `POST /v2/tweets {text, mediaIds?, replyTo?}`
- `GET /v2/timeline/home?cursor&limit=50`
- `GET /v2/users/{id}/tweets?cursor`
- `POST /v2/tweets/{id}/like`, `POST /v2/tweets/{id}/retweet`
- `GET /v2/search?q=…&cursor`, `GET /v2/trends?location=…`

### Data model
- **tweets** (sharded by tweet id; Manhattan/Cassandra-style): `tweet_id, author_id, text, media, reply_to, created_at, deleted`.
- **user_tweets** index: `author_id → [tweet_id desc]`.
- **social graph**: `follower → followees`, `followee → followers` (FlockDB-style sharded adjacency lists).
- **home timeline cache**: `user_id → [tweet_id…]` (Redis, capped ~800).
- **engagement counts**: sharded counters.
- **search index**: inverted index term → tweet ids (time-partitioned).

### High-level architecture
```mermaid
flowchart LR
    C[Clients] --> GW[API gateway]
    GW --> TW[Tweet service] --> TDB[(Tweet store<br/>sharded by id)]
    TW --> K[[Kafka: tweet events]]
    K --> FO[Fan-out service]
    FO --> SG[(Social graph)]
    FO --> TC[(Timeline cache<br/>Redis cluster)]
    K --> SI[Search ingest] --> IDX[(Search index<br/>Earlybird-style)]
    K --> TR[Trends stream job<br/>windowed counts] --> TRS[(Trends store)]
    GW --> TL[Timeline service]
    TL --> TC
    TL --> CEL[Celebrity tweet merge]
    TL --> HY[Tweet hydration cache]
    GW --> SS[Search service] --> IDX
    GW --> TRS
```

**Components**
- **Tweet service**: validates, assigns Snowflake id, stores, publishes.
- **Fan-out service**: pushes tweet ids into followers' timelines (normal users only).
- **Timeline service**: reads cached ids, merges celebrity tweets, hydrates tweets and authors from caches, filters deleted/blocked.
- **Search ingest + index**: tokenises tweets into an inverted index within seconds.
- **Trends**: streaming counts of hashtags/phrases per location over sliding windows, compared to baseline to find spikes.

### Request flows
```mermaid
sequenceDiagram
    participant A as Author
    participant T as Tweet service
    participant K as Kafka
    participant F as Fan-out
    participant G as Graph
    participant R as Timeline cache
    A->>T: POST tweet
    T->>T: id = snowflake()
    T->>T: store tweet
    T->>K: TweetCreated
    T-->>A: 201
    K->>F: consume
    F->>G: followers(author) (skip if > 1M followers)
    F->>R: LPUSH timeline:{follower} id (batched pipelines)
```

### Deep dives
**1. Hybrid fan-out**: same reasoning as Instagram. Accounts above a follower threshold are excluded from push; at read time the timeline service fetches recent tweets from the celebrities the reader follows (usually few) and merges. Inactive users (not logged in for 30 days) aren't pushed to; their timelines are rebuilt on login.

**2. Snowflake ids**: 41 bits timestamp + 10 bits machine + 12 bits sequence. Unique without coordination, roughly time-ordered (so timelines sort by id), and they encode creation time.

**3. Search**: a real-time inverted index in memory for recent tweets (minutes), with older segments on disk; queries hit many partitions in parallel (scatter-gather) and merge by relevance/recency.

**4. Trends**: a streaming job (Flink/Heron) counts terms per location in 5-minute windows and compares to historical averages; spam filters remove coordinated bot activity.

**5. Hot tweets**: a viral tweet gets millions of reads and likes; serve tweet hydration from replicated caches and aggregate counters in memory before flushing.

### Design patterns and why
| Pattern | Where | Why |
|---|---|---|
| Hybrid fan-out | Home timeline | Fast reads without celebrity write storms. |
| Event sourcing-ish stream | Kafka TweetCreated | One write feeds timelines, search, trends, notifications. |
| CQRS read models | Timeline cache, search index, trends store | Each read pattern gets its own optimised structure. |
| Snowflake ids | Tweets | Coordination-free unique, sortable ids. |
| Cache hydration | Timeline service | Timelines store ids only; details come from shared caches. |

### Scaling and caching
- Redis timeline cluster sharded by user id; replicas for reads.
- Tweet and user caches (Memcached) absorb hydration reads.
- Search partitions by time and hash.

### Failure scenarios
- **Fan-out lag during big events** → timelines delayed; the author sees own tweet immediately.
- **Timeline cache shard lost** → rebuild those users' timelines by pull.
- **Search ingest lag** → newest tweets missing from search briefly.

### Trade-offs
- Eventual timeline consistency for scalability.
- Memory cost of cached timelines vs latency.
- Chronological simplicity vs ranked engagement.

### How to present it in the interview
1. Requirements, read/write ratio and the celebrity problem.
2. Estimates → fan-out volume and cache size.
3. Architecture and tweet post flow.
4. Deep dives: hybrid fan-out, ids, search, trends.
5. Failures and trade-offs.

### Follow-ups
- Deleting a tweet? Mark deleted in the store and filter at hydration time; lazily remove ids from caches.
- Ranked timeline? Fetch a larger candidate set (cached ids + celebrity + recommended), score with a model, return top N.

## Design a News Feed system
id: hld-news-feed
level: Hard
time: 45
type: design
tags: hld, news feed, ranking, fan-out, pagination, cursor, facebook
related: hld-twitter, hld-instagram, api-pagination

### Quick
A news feed (Facebook-style) is **candidate generation + ranking + hydration**. Posts are written once and published as events; **feed candidates** are maintained per user by **hybrid fan-out** (pushed for normal friends/pages, pulled for high-fan-out sources). On read, the **feed service** fetches candidates, **ranks** them with features (affinity, recency, engagement), filters (privacy, seen, blocked), **hydrates** post details from caches and returns a page with a **cursor**. Everything after the post write is asynchronous and eventually consistent.

### Problem
Design the home feed for a social network where posts come from friends, groups and followed pages, ordered by relevance rather than only time.

### Clarifying questions
- Sources? *Friends (bidirectional, avg 300), groups, pages (some with millions of followers).*
- Ordering? *Ranked by relevance.*
- Scale? *1B DAU, each opens the feed ~10 times/day.*
- Content? *Text, photos, videos, links; privacy settings per post.*

### Functional requirements
- Publish posts; show a personalised, ranked, paginated feed; like/comment/share.
- Respect privacy (friends-only, custom lists) and blocks.

### Non-functional requirements
- Feed p99 < 500 ms; infinite scroll pagination without duplicates.
- New posts appear within seconds to minutes.
- Very high availability; graceful degradation (fall back to chronological if ranking is down).

### Capacity estimation
- Reads: 1B × 10 = 10B/day ≈ **115K/s**, peak ~350K/s.
- Posts: ~1B/day ≈ 12K/s.
- Fan-out pushes: 12K/s × ~300 ≈ 3.6M/s (normal users only; pages pulled).
- Candidate store: 1B users × 1,000 ids × 8 bytes ≈ **8 TB** (sharded cache/KV).

### API design
- `GET /v1/feed?cursor={opaque}&limit=20` → `{items[], nextCursor}`
- `POST /v1/posts {content, audience}`
- Cursor encodes the ranking session or the last seen (score, id) so pages don't repeat.

### Data model
- **posts** (sharded by post id) with author and audience.
- **edges**: friendships, group memberships, page follows.
- **feed candidates** (KV/Redis): `user_id → [(post_id, source, ts)]`.
- **features**: user–author affinity scores, post engagement stats (feature store).
- **seen log**: recently shown post ids per user (to avoid repeats).

### High-level architecture
```mermaid
flowchart LR
    W[Writer] --> PS[Post service] --> PDB[(Posts DB)]
    PS --> K[[Kafka: PostCreated]]
    K --> FO[Fan-out workers] --> CAND[(Feed candidates<br/>per user)]
    FO --> GR[(Social graph)]
    K --> FEAT[Feature pipeline] --> FS[(Feature store)]
    R[Reader] --> FD[Feed service]
    FD --> CAND
    FD --> PULL[Pull from pages/groups<br/>with huge audiences]
    FD --> RANK[Ranking service<br/>ML model]
    RANK --> FS
    FD --> FILT[Privacy / block / seen filters]
    FD --> HYD[Hydration: post, author, counts caches]
    FD --> SEEN[(Seen log)]
```

**Components**
- **Fan-out workers**: on post, write candidate entries to friends' feeds (respecting audience).
- **Pull sources**: high-fan-out pages and groups fetched at read time.
- **Ranking service**: scores candidates (e.g. predicted probability of like/comment/share) using features; fallback chronological.
- **Filters**: privacy rechecked at read time (settings can change), blocks, already seen.
- **Hydration**: batched cache lookups for post content, author info, counts.

### Request flows
```mermaid
sequenceDiagram
    participant U as User
    participant F as Feed service
    participant C as Candidates store
    participant P as Pull sources
    participant R as Ranking
    participant H as Hydration caches
    U->>F: GET /feed?cursor=abc
    F->>C: get candidates (≈500)
    F->>P: recent posts from followed pages/groups
    F->>F: dedupe, privacy/block/seen filters
    F->>R: score(candidates, user features)
    R-->>F: ranked list
    F->>H: hydrate top 20
    F->>F: record seen, build next cursor
    F-->>U: 20 items + nextCursor
```

### Deep dives
**1. Candidate generation vs ranking**: generation is cheap and broad (hundreds of candidates from push and pull); ranking is expensive and precise (a model over features). Splitting them lets each scale and evolve separately: the classic two-stage recommender design.

**2. Pagination with a ranked feed**: offsets break when new posts arrive. Use an opaque cursor: either a ranking session id (the ranked list cached for a few minutes) or the last returned (score, id) pair, plus the seen log to avoid repeats across refreshes.

**3. Privacy correctness**: fan-out respects the audience at write time, but settings can change, so the read path rechecks visibility for the final page. Never rely only on precomputed candidates for access control.

**4. Degradation**: if ranking times out (e.g. 100 ms budget), fall back to recency ordering; if hydration for one item fails, drop that item rather than the page.

### Design patterns and why
| Pattern | Where | Why |
|---|---|---|
| Two-stage recommendation (candidates → rank) | Feed read path | Bounded cost for expensive ML scoring. |
| Hybrid fan-out | Candidate maintenance | Write amplification bounded for huge pages. |
| Cursor-based pagination | Feed API | Stable infinite scroll under constant change. |
| Graceful degradation / fallback | Ranking timeouts | Feed always loads. |
| Feature store | Ranking inputs | Consistent features for training and serving. |

### Scaling and caching
- Sharded candidate store; hydration caches with high hit rates; ranking service scaled on CPU/GPU.
- Precompute a first page for very active users during off-peak.

### Failure scenarios
- **Ranking down** → chronological fallback.
- **Candidate store shard down** → pull-based rebuild for affected users.
- **Fan-out lag** → posts appear later; author sees own post immediately.

### Trade-offs
- Freshness vs cost of fan-out.
- Ranking quality vs latency budget.
- Storage of candidates vs compute at read time.

### How to present it in the interview
1. Requirements: ranked, paginated, privacy.
2. Architecture: write path with fan-out, read path with candidates → rank → filter → hydrate.
3. Walk the read flow; explain the two stages.
4. Deep dives: pagination cursors, privacy at read time, degradation.

### Follow-ups
- Ads in the feed? A separate ads service returns candidates; the feed blends them at fixed slots with frequency caps.
- How do you avoid showing the same post twice after a refresh? Keep a seen log (bloom filter or recent id set) per user.

## Design YouTube
id: hld-youtube
level: Hard
time: 50
type: design
tags: hld, youtube, video upload, transcoding, adaptive streaming, cdn, hls
related: hld-netflix, hld-file-upload-service, cdn

### Quick
**Upload**: resumable chunked upload of the original to **object storage**; an event starts a **transcoding pipeline** (DAG of jobs on a worker fleet) that splits the video into segments, encodes multiple **resolutions/bitrates** (240p–4K, H.264/VP9/AV1), packages them for **HLS/DASH** with manifests, and generates thumbnails. **Watch**: the player fetches the manifest and segments from a **CDN**, switching bitrate with network conditions (**adaptive bitrate streaming**). Metadata, search, comments and view counts are separate services; views are counted asynchronously.

### Problem
Users upload videos that others can watch smoothly on any device and network, worldwide, plus browse, search, like and comment.

### Clarifying questions
- Scale? *2B monthly users, 500 hours of video uploaded per minute, 1B hours watched per day.*
- Live streaming? *Out of scope (mention).*
- Recommendations? *Out of scope beyond a mention.*

### Functional requirements
- Upload videos (large files, resumable); process into streamable formats.
- Watch with adaptive quality; seek.
- Video metadata, search, likes, comments, view counts.

### Non-functional requirements
- Playback starts quickly (< 2 s) and rarely buffers; global availability.
- Uploads never lost; processing within minutes.
- Cost efficiency: storage and egress are the biggest costs.

### Capacity estimation
- Uploads: 500 h/min ≈ 30K hours/hour. 1 hour of 1080p original ≈ 3 GB → ~**2 PB/day** of originals before transcoding; transcoded renditions add ~2×.
- Watch: 1B hours/day; at ~3 Mbps average ≈ 1.35 GB/hour → **~1.35 EB/day egress**: only feasible with CDNs and edge caches inside ISPs.
- Metadata reads: tens of billions/day of page and API views.

### API design
- `POST /v1/uploads` → `{uploadId, chunkUrls}`; `PUT` chunks; `POST /v1/uploads/{id}/complete`.
- `POST /v1/videos {uploadId, title, description, tags, visibility}`
- `GET /v1/videos/{id}` → metadata + manifest URL.
- `GET /v1/search?q=`, `POST /v1/videos/{id}/views` (batched from player), comments/likes endpoints.

### Data model
- **videos** (sharded SQL/Spanner or Bigtable): `video_id, owner, title, description, status (UPLOADING, PROCESSING, READY), duration, renditions[], created_at`.
- **renditions**: resolution, codec, bitrate, manifest key, segment prefix.
- **object storage**: originals (cold tier after processing), segments per rendition.
- **view counts**: sharded counters aggregated from event streams.
- **comments**: partitioned by `video_id`.

### High-level architecture
```mermaid
flowchart LR
    Cr[Creator] -->|resumable chunks| UP[Upload service] --> RAW[(Object storage: originals)]
    RAW -->|UploadComplete| Q[[Job queue]]
    Q --> ORCH[Transcode orchestrator<br/>DAG]
    ORCH --> TW[Transcoding workers<br/>split → encode → package]
    TW --> SEG[(Object storage: segments + manifests)]
    ORCH --> MD[(Video metadata DB)]
    SEG --> CDN[CDN / ISP edge caches]
    V[Viewer player] -->|manifest + segments| CDN
    V --> API[Video API] --> MD
    API --> SRCH[Search service]
    V -->|view/heartbeat events| EV[[Event stream]] --> VC[View counting + analytics]
    API --> CM[Comments / likes services]
```

**Components**
- **Upload service**: chunked, resumable uploads (each chunk retried independently), integrity checks.
- **Transcode orchestrator**: builds a DAG: inspect → split into GOP-aligned chunks → encode each chunk per rendition in parallel → merge → package HLS/DASH → thumbnails → moderation → mark READY.
- **CDN**: popular segments cached at edges and inside ISPs; long-tail fetched from origin storage.
- **View pipeline**: player heartbeats → stream processing → deduplicated, fraud-filtered counts.

### Request flows
```mermaid
sequenceDiagram
    participant C as Creator
    participant U as Upload service
    participant S as Object storage
    participant O as Orchestrator
    participant W as Workers
    participant M as Metadata
    C->>U: start upload
    loop each 8 MB chunk (resumable)
        C->>S: PUT chunk (presigned)
    end
    C->>U: complete
    U->>O: VideoUploaded
    O->>W: split into segments, encode 240p…4K in parallel
    W->>S: write segments + HLS/DASH manifests
    O->>M: status = READY, renditions
```

```mermaid
sequenceDiagram
    participant P as Player
    participant A as Video API
    participant E as CDN edge
    P->>A: GET /videos/abc
    A-->>P: metadata + manifest URL
    P->>E: GET master.m3u8
    loop every few seconds
        P->>P: measure bandwidth and buffer
        P->>E: GET next segment at chosen bitrate
    end
```

### Deep dives
**1. Parallel transcoding**: encoding a 2-hour 4K video on one machine takes hours. Splitting into segments (aligned to keyframes) and encoding them in parallel across hundreds of workers finishes in minutes; then the outputs are stitched/packaged. Popular-format renditions first (360p/720p) so the video becomes watchable quickly; higher ones follow.

**2. Adaptive bitrate streaming**: each rendition is cut into 2–6 second segments listed in manifests (HLS `.m3u8`, DASH `.mpd`). The player picks the bitrate per segment based on measured throughput and buffer level, so quality drops instead of stalling.

**3. CDN strategy**: a tiny fraction of videos gets most views. Cache popular segments at edges and in ISP appliances; long-tail videos come from regional origins. Pre-warm caches for anticipated popular uploads.

**4. View counting**: counts must be fast to update and resistant to fraud: aggregate player events in streams (dedupe per user/session, bot filtering), update counters asynchronously; displayed counts may lag.

### Design patterns and why
| Pattern | Where | Why |
|---|---|---|
| Pipes and filters / workflow DAG | Transcoding | Parallel, retryable stages; easy to add steps (captions, moderation). |
| Event-driven processing | Upload complete → pipeline | Decouples upload from heavy processing. |
| CDN + tiered caching | Playback | Only way to handle exabyte-scale egress with low latency. |
| Asynchronous aggregation | View counts | Write-heavy counters without hot-row contention. |

### Scaling and caching
- Transcoding fleet autoscales on queue depth (spot/preemptible instances for cost).
- Metadata cached heavily; search index separate.
- Storage tiers: originals to cold storage after processing; unpopular renditions to cheaper tiers.

### Failure scenarios
- **Worker dies mid-encode** → the segment job is retried (idempotent outputs by job id).
- **Upload interrupted** → resume from the last confirmed chunk.
- **CDN edge outage** → traffic shifts to other PoPs/origin shield.

### Trade-offs
- Number of renditions (better playback) vs storage and compute cost.
- Encoding codec efficiency (AV1 smaller files, expensive to encode) vs speed: encode popular videos in costly codecs only.

### How to present it in the interview
1. Requirements and the two flows (upload/process vs watch).
2. Estimates: storage and egress dominate → CDN.
3. Upload + transcoding pipeline with diagram.
4. Playback with ABR and CDN.
5. Views, failures, trade-offs.

### Follow-ups
- Live streaming? Ingest RTMP/SRT, transcode in real time into short segments (LL-HLS), push through CDN with low latency targets.
- Copyright detection? Fingerprint audio/video during processing and match against a reference database.

## Design Netflix
id: hld-netflix
level: Hard
time: 45
type: design
tags: hld, netflix, streaming, cdn, open connect, recommendations, microservices, resilience
related: hld-youtube, cdn, circuit-breaker

### Quick
Two planes. The **control plane** (in the cloud: AWS) runs microservices for sign-up, catalogue, personalised home rows, playback authorisation, DRM licences and billing, fronted by an API gateway with heavy **resilience patterns** (circuit breakers, fallbacks, bulkheads, chaos testing). The **data plane** is Netflix's own CDN, **Open Connect**: appliances inside ISPs pre-filled overnight with the titles predicted to be popular, so playback bytes rarely cross the internet backbone. Content is encoded **per title/shot** into many renditions; players use adaptive bitrate.

### Problem
Design a subscription video streaming service for a fixed catalogue of movies and series, streamed to hundreds of millions of devices worldwide with minimal buffering.

### Clarifying questions
- Catalogue size? *~20K titles, a few PB in all renditions.*
- Scale? *250M subscribers, peak ~40M concurrent streams.*
- Differences from YouTube? *No user uploads; studio content ingested in advance; heavy personalisation; DRM.*

### Functional requirements
- Browse a personalised home page; search; play with resume across devices; profiles; downloads for offline viewing.

### Non-functional requirements
- Playback starts in ~1–2 s, minimal rebuffering, high video quality per available bandwidth.
- Extremely high availability of browsing and playback (outages are very visible).
- Content protection (DRM).

### Capacity estimation
- Peak 40M streams × ~5 Mbps ≈ **200 Tbps** at peak: impossible from a few data centres; requires ISP-embedded caches.
- Control-plane requests: home page loads, playback starts, heartbeats (every few seconds per stream) ≈ millions/s.

### API design
- `GET /home?profileId` → rows of titles (personalised).
- `POST /playback/start {titleId, deviceCaps}` → `{manifestUrls (nearest OCA), licenceUrl, resumePosition}`.
- `POST /playback/heartbeat {position, bitrate, errors}`.
- `GET /search?q=`.

### Data model
- **catalogue** metadata (Cassandra/EVCache-cached): titles, episodes, artwork, availability by country.
- **viewing history / bookmarks** (Cassandra by profile): resume positions.
- **personalisation** precomputed rows per profile (offline ML) + real-time adjustments.
- **encoded assets** in object storage, replicated to Open Connect appliances.

### High-level architecture
```mermaid
flowchart LR
    D[Device app] --> GW[API gateway<br/>Zuul]
    GW --> HOME[Home / personalisation service]
    GW --> PB[Playback service]
    GW --> SR[Search service]
    PB --> DRM[DRM licence service]
    PB --> STEER[Steering: pick best OCA]
    HOME --> EV[(EVCache)]
    HOME --> REC[(Precomputed recommendations)]
    PB --> VH[(Viewing history<br/>Cassandra)]
    D -->|video segments| OCA[Open Connect appliance<br/>inside the ISP]
    ING[Studio ingest] --> ENC[Encoding pipeline<br/>per-title, per-shot] --> S3[(Origin storage)]
    S3 -->|nightly fill of predicted popular titles| OCA
    D -->|heartbeats, QoE| K[[Kafka]] --> AN[Analytics + ML training]
```

**Components**
- **API gateway** + many microservices (home, playback, search, profiles, billing), each with fallbacks.
- **Playback service**: checks entitlement, picks the best Open Connect appliances for this client (steering), returns manifests and a DRM licence URL.
- **Open Connect**: appliances in ISP networks and IXPs; filled during off-peak hours based on popularity predictions.
- **Encoding pipeline**: per-title (and per-shot) encoding ladders: simple animations need lower bitrates than action films for the same quality.
- **Data/ML**: viewing events power recommendations and quality-of-experience monitoring.

### Request flows
```mermaid
sequenceDiagram
    participant D as Device
    participant G as Gateway
    participant P as Playback service
    participant S as Steering
    participant L as DRM licence
    participant O as Open Connect (ISP)
    D->>G: POST /playback/start(title, device caps)
    G->>P: authorise subscription + country rights
    P->>S: best OCAs for client IP
    S-->>P: [oca-blr-3, oca-blr-7]
    P-->>D: manifest URLs, licence URL, resume at 41:12
    D->>L: get licence (encrypted keys)
    loop playback
        D->>O: GET segment (bitrate chosen by ABR)
        D->>G: heartbeat(position, bitrate)
    end
```

### Deep dives
**1. Open Connect and proactive caching**: unlike a pull CDN, Netflix knows its catalogue and predicts tomorrow's popular titles per region, so it pushes them to appliances overnight when links are idle. During the evening peak, most bytes are served from inside the viewer's ISP.

**2. Resilience of the control plane**: dozens of services per request. Every call has timeouts, circuit breakers (Hystrix-era, now Resilience4j-style) and fallbacks: if personalisation fails, show popular titles; if the "continue watching" row fails, hide it. Chaos engineering (Chaos Monkey) regularly kills instances to prove it works. Multi-region active-active with traffic shifting on regional failures.

**3. Encoding efficiency**: per-title and per-shot encoding plus modern codecs reduce bitrate for the same quality, directly cutting CDN cost and improving quality on slow networks.

**4. Personalisation**: precomputed candidate rows per profile (offline training), artwork personalisation, and real-time adjustments from recent activity, all served from caches.

### Design patterns and why
| Pattern | Where | Why |
|---|---|---|
| Control plane / data plane split | Cloud services vs Open Connect | Bytes and business logic scale differently. |
| Proactive (push) CDN | Open Connect fills | Predictable catalogue → pre-position content off-peak. |
| Circuit breaker + fallback + bulkhead | Every service call | One failing dependency degrades a row, not the app. |
| Chaos engineering | Production | Verifies resilience continuously. |
| Precomputed recommendations (CQRS) | Home rows | Expensive ML offline, fast reads online. |

### Scaling and caching
- EVCache (Memcached-based, replicated across zones) for metadata and personalisation.
- Stateless services autoscale; Cassandra for high-write viewing history.

### Failure scenarios
- **AWS region failure** → shift traffic to other regions (active-active).
- **OCA failure** → steering picks another appliance or falls back to IXP/cloud origins.
- **Recommendation service failure** → fallback rows from popularity.

### Trade-offs
- Owning a CDN (huge investment, massive savings and quality at scale) vs third-party CDNs.
- Precomputation (fast, slightly stale) vs real-time personalisation (costly).

### How to present it in the interview
1. Clarify the difference from YouTube (fixed catalogue, DRM, personalisation).
2. Estimates → egress forces ISP-embedded caching.
3. Control plane vs data plane diagram; walk playback start.
4. Deep dives: Open Connect, resilience patterns, encoding.

### Follow-ups
- How does resume across devices work? Heartbeats store position per profile per title in Cassandra; the next device reads it at playback start.
- Downloads? Same encoded files with a DRM licence allowing offline playback for limited time.
