title: HLD Problems: Social, Messaging and Media
blurb: WhatsApp, chat apps, Instagram, Twitter/X, news feed, YouTube and Netflix.
group: System Design Problems

## Design WhatsApp
id: hld-whatsapp
level: Hard
time: 45
type: design
tags: hld, whatsapp, messaging, websockets, delivery receipts, e2e encryption
related: hld-chat-application, hld-notification-system, cassandra

### Quick
Clients keep a persistent connection (WebSocket/MQTT-like) to a **gateway** tier; a session registry maps user → gateway. Sending: message gets a server sequence per conversation, is stored durably (Cassandra-style, partitioned by conversation), routed to the recipient's gateway if online, otherwise queued and push-notified. ACKs drive sent/delivered/read receipts. Content is end-to-end encrypted (Signal protocol): servers route ciphertext.

### Problem
Reliable 1:1 and group messaging for billions of users on mobile networks.

### Functional requirements
- 1:1 and group chat (up to ~1K members), delivery/read receipts, offline delivery, media sharing, last seen/online status, multi-device.

### Non-functional requirements
- Low latency (< 200 ms in-region), no message loss, per-conversation ordering, E2E privacy, battery- and bandwidth-efficient.

### Capacity estimation
- 2B users, 100B messages/day ≈ 1.2M msgs/s average; ~100 B per message metadata → ~10 TB/day; tens of millions of concurrent connections (~50–100K per gateway node).

### API design
- Connection protocol messages: `SEND {clientMsgId, convId, ciphertext}`, `ACK {msgId, state}`, `SYNC {convId, afterSeq}`; REST for media upload (pre-signed URLs) and contacts.

### Database schema
- `messages(conv_id, seq, msg_id, sender, ciphertext_ref, ts)` partitioned by `conv_id` (bucketed by time); `inbox_pending(user_id, msg_id)` for undelivered messages; `sessions(user_id → gateway_id)` in Redis; `groups(group_id, members)`.

### Architecture
```mermaid
flowchart LR
    A[Phone A] <--> GW1[Gateway 1]
    B[Phone B] <--> GW2[Gateway 2]
    GW1 --> MS[Message service]
    MS --> SEQ[Sequencer per conversation]
    MS --> DB[(Message store: Cassandra)]
    MS --> REG[(Session registry: Redis)]
    MS --> GW2
    MS --> PUSH[Push service: APNs / FCM]
    A --> MED[Media service] --> S3[(Object storage + CDN)]
```

### Components
- Gateways (connection termination, heartbeats), message service (persist, route, fan-out), session registry, group service, push service, media service, key distribution service for E2E.

### Data flow
A sends → gateway → message service assigns seq, persists, ACKs A (✓ sent) → looks up B's gateway → delivers → B ACKs (✓✓ delivered) → read event later (blue ticks). If B offline: store pending + push notification; on reconnect B syncs from last seq.

### Scaling
- Gateways scale by connections; message store partitioned by conversation; groups fan out via per-member delivery (large groups use fan-out on read).

### Caching
- Session registry, recent messages per conversation, group membership.

### Database selection
- Wide-column store for append-heavy, conversation-ordered messages; Redis for presence/sessions.

### Failure scenarios
- Gateway crash → clients reconnect elsewhere; undelivered messages remain pending. Duplicate sends on retry → dedupe by `clientMsgId`.

### Bottlenecks
- Presence updates are chatty → batch, throttle, subscribe only to visible contacts.

### Trade-offs
- Store-and-forward (delete after delivery, WhatsApp-like privacy) vs server-side history (multi-device convenience).

### Security
- Signal protocol E2E, servers can't read content; metadata minimisation; media encrypted with per-file keys.

### Follow-ups
- How does multi-device work with E2E? (Each device has its own keys; sender encrypts per device.)

## Design a Chat Application (Slack-style team messaging)
id: hld-chat-application
level: Hard
time: 45
type: design
tags: hld, chat, channels, websockets, pub sub, search
related: hld-whatsapp, kafka-fundamentals, hld-search-autocomplete

### Quick
Workspaces contain channels; messages are persisted per channel with server-assigned ordering, then fanned out over a pub/sub layer to the WebSocket servers holding subscribed users' connections. Unread counts, threads, mentions and search are derived asynchronously from a message event stream.

### Problem
Real-time channel-based messaging for organisations with history, search and integrations.

### Functional requirements
- Channels (public/private), DMs, threads, reactions, mentions, unread counts, message edit/delete, search history, file sharing, bots/webhooks.

### Non-functional requirements
- Messages appear < 500 ms for online members; full history retained (per policy); workspace isolation.

### Capacity estimation
- 20M DAU, 50 messages/user/day = 1B messages/day ≈ 12K/s; average channel fan-out 20 → ~250K deliveries/s.

### API design
- REST: `POST /channels/{id}/messages`, `GET /channels/{id}/messages?before=cursor`; WebSocket events: `message.created`, `typing`, `read`.

### Database schema
- `messages(channel_id, message_ts, user_id, text, thread_ts, edited_at)` partitioned by channel; `channel_members(channel_id, user_id, last_read_ts)`; search index (Elasticsearch) per workspace.

### Architecture
```mermaid
flowchart LR
    C[Clients] <--> WS[WebSocket servers]
    C --> API[Messaging API]
    API --> DB[(Message store)]
    API --> K[[Event stream]]
    K --> FAN[Fan-out service] --> PS[(Pub/Sub: Redis or Kafka)] --> WS
    K --> SRCH[Search indexer] --> ES[(Elasticsearch)]
    K --> NTF[Notifications / mentions]
```

### Components
- API (writes), WebSocket servers (subscriptions per channel), fan-out service, read-state service, search indexer, integrations service.

### Data flow
Post → persist → event → fan-out to channel topic → each WS server pushes to its connected members → clients update unread state; mentions trigger notifications for offline users.

### Scaling
- Shard by workspace/channel; WS servers subscribe only to channels of connected users; huge channels use sampling of typing events and lazy unread counts.

### Caching
- Recent messages per channel, membership lists, presence.

### Database selection
- Sharded relational (Slack famously uses Vitess/MySQL) or wide-column; Elasticsearch for search.

### Failure scenarios
- WS reconnect storms after deploys → jittered reconnects; clients resync from last seen timestamp.

### Bottlenecks
- Very large channels (100K members) → fan-out on read for them, aggregated notifications.

### Trade-offs
- Push everything vs notify-and-fetch; per-workspace isolation vs shared infrastructure efficiency.

### Security
- Workspace-level tenancy checks on every query, enterprise key management, retention and legal hold, DLP integrations.

### Follow-ups
- How do you compute unread counts cheaply? (Store last_read_ts per member; count messages after it lazily or maintain counters.)

## Design Instagram
id: hld-instagram
level: Hard
time: 45
type: design
tags: hld, instagram, photo sharing, feed, cdn, fan-out
related: hld-news-feed, hld-file-upload-service, cdn

### Quick
Uploads go directly to object storage via pre-signed URLs; an async pipeline creates resized variants and stores metadata. Follow graph in a sharded store; home feed built by **hybrid fan-out** (push post IDs to followers' feed caches, pull for celebrities); media served via CDN; likes/comments counters handled with sharded counters and eventual consistency.

### Problem
Users share photos/videos, follow others and browse a personalised feed.

### Functional requirements
- Upload media with caption, follow/unfollow, home feed, profile grid, likes and comments, stories (24 h).

### Non-functional requirements
- Feed load < 300 ms; uploads durable; high availability for reads; eventual consistency acceptable for counts.

### Capacity estimation
- 500M DAU; 100M uploads/day (~1.2K/s); feed reads 500M × 10/day ≈ 60K/s; media 100M × 2 MB × variants ≈ 600 TB/day.

### API design
- `POST /v1/media/upload-url` → pre-signed URL; `POST /v1/posts {mediaId, caption}`; `GET /v1/feed?cursor=`; `POST /v1/posts/{id}/likes`.

### Database schema
- `posts(post_id, user_id, media_keys, caption, created_at)` sharded by user; `follows(follower_id, followee_id)` both directions; `feed:{userId}` Redis list of post IDs; `likes(post_id, user_id)` + counter.

### Architecture
```mermaid
flowchart LR
    C[App] --> API[API Gateway]
    C -->|pre-signed upload| S3[(Object storage)]
    S3 --> MP[Media pipeline: resize, transcode] --> S3
    API --> PS[Post service] --> PDB[(Posts DB)]
    PS --> K[[Post events]]
    K --> FO[Fan-out service] --> FC[(Feed cache: Redis)]
    API --> FS[Feed service] --> FC
    FS --> PDB
    C --> CDN[CDN] --> S3
```

### Components
- Media pipeline, post service, graph service, fan-out workers, feed service (merge pushed + pulled posts, rank), counters service.

### Data flow
Upload to S3 → post created → event → fan-out to followers (skip celebrities) → feed request reads cached IDs + celebrity posts → hydrate posts and media URLs → rank → return.

### Scaling
- Shard posts and graph by user ID; fan-out workers scale with events; CDN offloads media.

### Caching
- Feed ID lists, post objects, user profiles, counters (write-back aggregation).

### Database selection
- Sharded relational/wide-column for posts and graph; Redis for feeds; object storage + CDN for media.

### Failure scenarios
- Fan-out lag → feed slightly stale; pipeline failure → retry, post visible when variants ready.

### Bottlenecks
- Celebrity fan-out (millions of followers) → pull model for them.

### Trade-offs
- Push (fast reads, write amplification) vs pull (cheap writes, slow reads): hybrid.

### Security
- Private accounts enforced in feed hydration; signed media URLs for private content; abuse detection.

### Follow-ups
- How do stories expire? (TTL keys, separate store, client-side ordering.)

## Design Twitter / X
id: hld-twitter
level: Hard
time: 45
type: design
tags: hld, twitter, timeline, fan-out, search, trends
related: hld-news-feed, hld-instagram, hld-search-autocomplete

### Quick
Tweets are stored once (sharded by tweet ID, Snowflake IDs give time order); home timelines are precomputed in Redis by fanning out tweet IDs to followers on write, except for high-follower accounts whose tweets are merged at read time. Search indexes tweets in near real time; trends come from streaming counts over sliding windows.

### Problem
Post short messages, follow users, read a home timeline, search and see trends.

### Functional requirements
- Tweet (text, media), follow, home and user timelines, likes/retweets, search, trending topics, notifications.

### Non-functional requirements
- Timeline p99 < 200 ms; tweets visible to followers within seconds; read-heavy (100:1).

### Capacity estimation
- 200M DAU, 500M tweets/day ≈ 6K/s (peak 3×); timeline reads ~300K/s; average 200 followers → ~1.2M fan-out writes/s.

### API design
- `POST /v1/tweets`; `GET /v1/timeline/home?cursor=`; `GET /v1/users/{id}/tweets`; `GET /v1/search?q=`; `GET /v1/trends?location=`.

### Database schema
- `tweets(tweet_id, user_id, text, media, created_at)`; `follows`; Redis `timeline:{userId}` capped list of tweet IDs (~800); search inverted index; counters.

### Architecture
```mermaid
flowchart LR
    C[Clients] --> GW[API Gateway]
    GW --> TW[Tweet service] --> TDB[(Tweet store)]
    TW --> K[[Tweet stream]]
    K --> FO[Fan-out] --> TL[(Timeline cache)]
    K --> IDX[Search indexer] --> ES[(Search index)]
    K --> TR[Trends: stream counts] --> TRC[(Trends cache)]
    GW --> TLS[Timeline service] --> TL
    TLS --> TDB
```

### Components
- Snowflake ID service, tweet service, social graph, fan-out, timeline mixer (merge celebrity tweets + rank), search, trends (Count-Min Sketch + heavy hitters per region).

### Data flow
Tweet → store → event → fan-out IDs to followers' timeline caches → home timeline read merges cache + celebrity pulls → hydrate tweets.

### Scaling
- Shard tweets by ID, graph by user; timeline caches only for active users (rebuild on demand for inactive).

### Caching
- Timeline lists, hot tweets, user objects; CDN for media.

### Database selection
- Distributed KV/wide-column for tweets; Redis for timelines; Lucene-based search.

### Failure scenarios
- Fan-out backlog during spikes (events) → degrade to pull for some users; cache loss → rebuild timeline from graph + recent tweets.

### Bottlenecks
- Celebrity tweets (100M followers) and spikes (sports events).

### Trade-offs
- Precomputed timelines (memory + write cost) vs on-demand merge (CPU at read time).

### Security
- Abuse/spam detection, rate limits, private accounts, content moderation pipeline.

### Follow-ups
- Edit tweet? (Versioned tweets; timelines hold IDs so hydration shows the latest version.)

## Design a News Feed system
id: hld-news-feed
level: Hard
time: 40
type: design
tags: hld, news feed, ranking, fan-out, pagination
related: hld-twitter, hld-instagram, api-pagination

### Quick
Feed = candidate generation (posts from friends/follows/groups, via precomputed inboxes or pull) + ranking (ML model scoring engagement probability) + hydration + cursor pagination. Store a per-user feed inbox of post IDs, rank on read with fresh features, and cache the ranked page.

### Problem
Show each user a personalised, ranked stream of content from their network (Facebook/LinkedIn style).

### Functional requirements
- Publish posts; personalised ranked feed; infinite scroll; hide/see less; ads insertion slots.

### Non-functional requirements
- Feed < 500 ms; freshness within minutes; scalable to billions of users.

### Capacity estimation
- 1B DAU × 10 feed loads/day ≈ 115K/s; candidate pool ~500 posts per request → ranking 50M items/s → efficient two-stage ranking.

### API design
- `GET /v1/feed?cursor=&limit=20` → `{items:[{postId, author, content, score}], nextCursor}`; `POST /v1/feed/feedback {postId, action}`.

### Database schema
- `posts`, `edges(user, friend)`, `feed_inbox(user_id, post_id, ts)` (wide-column), feature store for ranking, `seen(user_id, post_id)` bloom/sketch.

### Architecture
```mermaid
flowchart LR
    P[Post service] --> K[[Post events]] --> FO[Fan-out to inboxes] --> IN[(Feed inbox store)]
    C[Client] --> FS[Feed service]
    FS --> IN
    FS --> CG[Candidate generation: pull sources]
    FS --> RK[Ranking service] --> FST[(Feature store)]
    FS --> HY[Hydration: posts, users, media]
```

### Components
- Fan-out, inbox store, candidate generators (friends, groups, recommended), light ranker (cheap) then heavy ranker (ML), mixer (diversity, ads), hydration, feedback logging.

### Data flow
Request → gather candidates (inbox + pulled sources) → filter seen/blocked → rank → diversify → hydrate → return with cursor; impressions logged for model training.

### Scaling
- Inbox store partitioned by user; rankers horizontally scaled with model caching; precompute first page for active users.

### Caching
- Ranked first page cached briefly; post and user objects; feature caches.

### Database selection
- Wide-column for inboxes, graph store/cache for edges, feature store (Redis/online store).

### Failure scenarios
- Ranking service slow → fall back to reverse-chronological; fan-out lag → pull recent posts.

### Bottlenecks
- Ranking cost per request → two-stage ranking and candidate caps.

### Trade-offs
- Freshness vs ranking quality; push vs pull; chronological transparency vs engagement optimisation.

### Security
- Privacy checks at hydration (audience settings change after fan-out), integrity filters.

### Follow-ups
- Cursor design for a ranked, changing feed? (Session-scoped snapshot of ranked IDs, cursor = offset into it.)

## Design YouTube
id: hld-youtube
level: Hard
time: 45
type: design
tags: hld, youtube, video upload, transcoding, adaptive streaming, cdn
related: hld-netflix, hld-file-upload-service, cdn

### Quick
Resumable uploads to object storage → a transcoding DAG (split into chunks, encode in parallel to multiple resolutions/codecs, package into HLS/DASH segments, thumbnails) → metadata and search indexing → playback through CDN with adaptive bitrate. View counts and recommendations come from event streams.

### Problem
Users upload videos that millions watch smoothly on any device and network.

### Functional requirements
- Upload, process, watch (adaptive), search, recommendations, likes/comments, view counts, channels/subscriptions.

### Non-functional requirements
- Smooth playback (low rebuffering), fast start; uploads processed in minutes; huge storage; high availability for playback.

### Capacity estimation
- 500 hours uploaded/minute; ~1 GB per hour per rendition × ~6 renditions → ~180 TB/hour of output storage; billions of views/day → most bytes served by CDN.

### API design
- `POST /v1/uploads` (resumable session) → upload chunks; `GET /v1/videos/{id}` metadata + manifest URL; `GET /v1/search?q=`.

### Database schema
- `videos(id, owner, title, status, durations, renditions)`, `channels`, `subscriptions`, view events in a stream → aggregated counts; search index.

### Architecture
```mermaid
flowchart LR
    U[Uploader] --> UP[Upload service] --> RAW[(Raw storage)]
    RAW --> Q[[Transcode jobs]] --> TC[Transcoding workers] --> SEG[(Segments storage)]
    TC --> META[(Video metadata DB)]
    V[Viewer] --> API[Playback API] --> META
    V --> CDN[CDN edges] --> SEG
    V --> EV[[View events]] --> AGG[Counts + recommendations]
```

### Components
- Upload service (resumable sessions), DAG scheduler for transcoding, workers (GPU/CPU), packager, metadata service, playback API (signed manifest URLs), CDN, analytics pipeline.

### Data flow
Upload → raw stored → job DAG (split, encode, merge, package, thumbnails, moderation) → status READY → playback: manifest → client picks bitrate per segment based on bandwidth.

### Scaling
- Transcoding scales horizontally per chunk; CDN tiering; popular videos pre-warmed; long-tail served from origin shields.

### Caching
- CDN segment caching, metadata caches, hot thumbnails.

### Database selection
- Object storage for media; sharded relational/Bigtable-like for metadata; streams + OLAP for analytics.

### Failure scenarios
- Worker crash → retry chunk; CDN edge failure → DNS/anycast reroute; partial renditions → publish when minimum set is ready.

### Bottlenecks
- Transcoding cost (prioritise popular uploads, codec choices), egress bandwidth.

### Trade-offs
- Pre-transcode all renditions vs on-demand for long-tail; codec efficiency (AV1) vs encode cost and device support.

### Security
- Signed URLs/DRM for premium content, content moderation, copyright detection (Content ID-like fingerprinting).

### Follow-ups
- Accurate view counts at scale? (Dedupe and fraud filtering in the stream; display approximate counts.)

## Design Netflix
id: hld-netflix
level: Hard
time: 45
type: design
tags: hld, netflix, streaming, cdn, open connect, recommendations, microservices
related: hld-youtube, cdn, circuit-breaker

### Quick
Netflix separates the **control plane** (AWS-hosted microservices: catalogue, user profiles, recommendations, playback authorisation, billing) from the **data plane** (Open Connect appliances inside ISPs serving pre-positioned video files). Content is encoded per title (per-shot) into many bitrates, pushed to edge caches during off-peak hours, and played with adaptive streaming; resilience patterns keep the UI working when services fail.

### Problem
Stream licensed/original video to hundreds of millions of members globally with minimal rebuffering.

### Functional requirements
- Browse catalogue, personalised rows, play with resume position, multiple profiles, downloads, subtitles/audio tracks, DRM.

### Non-functional requirements
- Very high availability of playback start; low startup time; global scale; graceful degradation.

### Capacity estimation
- Peak tens of Tbps of egress; catalogue small compared to UGC platforms but encoded into many variants (devices, bitrates, codecs, languages).

### API design
- `GET /v1/home` (personalised rows), `POST /v1/playback/start {titleId, profile}` → manifest + license URL + steering to nearest edge, `PUT /v1/progress`.

### Database schema
- Member/profile data (Cassandra-style for availability), viewing history (time series), catalogue metadata, license/entitlement data.

### Architecture
```mermaid
flowchart LR
    D[Device] --> API[Edge API gateway]
    API --> MS[Microservices: catalogue, recs, profiles, playback]
    MS --> DB[(Cassandra, EVCache)]
    MS --> STEER[Steering service]
    D --> OCA[Open Connect appliance in ISP]
    ORIG[(Encoded master storage)] -. off-peak fill .-> OCA
    D --> EV[[Playback events]] --> PIPE[Stream processing: QoE, recs training]
```

### Components
- Encoding pipeline (per-title/per-shot optimisation), Open Connect CDN, steering (choose best OCA per client), playback service + DRM, recommendation systems, resilience tooling (circuit breakers, fallbacks, chaos engineering).

### Data flow
Home page → personalised rows (cached, fallbacks to popular titles) → play → playback service authorises, returns manifest and OCA URLs → device streams segments from nearby OCA → heartbeats and QoE events stream back.

### Scaling
- Data plane scales with appliances in ISPs; control plane scales with stateless services, caches (EVCache) and multi-region active-active.

### Caching
- Pre-positioned content at the edge, personalised row caches, metadata caches.

### Database selection
- Cassandra for availability and multi-region writes; caches for hot data; S3 for masters.

### Failure scenarios
- Region evacuation (shift traffic to other regions), recommendation service down → generic rows, OCA failure → steering to another edge.

### Bottlenecks
- Peak evening egress; mitigated by ISP-embedded caches and efficient codecs.

### Trade-offs
- Owning a CDN (cost, control, quality) vs commercial CDN; precomputed vs real-time recommendations.

### Security
- DRM (Widevine/FairPlay/PlayReady), entitlement checks, account sharing controls, token-based device auth.

### Follow-ups
- How does adaptive bitrate decide quality? (Client-side algorithm using throughput and buffer level.)
