---
id: chat-system
title: Design a Chat System (WhatsApp / Messenger / Slack)
level: Hard
companies: Meta, WhatsApp, Microsoft, Amazon, Atlassian, Slack, Uber, Flipkart
summary: 1:1 and group messaging with real-time delivery, offline sync, ordering, receipts, presence and push.
---
## 1. Requirements

**Functional**
- 1:1 and group chats (groups up to ~1,000 members).
- Real-time delivery when online; messages delivered when the recipient comes back online.
- Sent / delivered / read receipts; online presence and last seen; multi-device sync.
- Media messages (images, video, docs). Out of scope: voice/video calls, E2E crypto details (mention briefly).

**Non-functional**
- 500M DAU, ~40 messages/user/day.
- Delivery latency p99 < 500 ms for online users.
- **No message loss**; ordering preserved within a conversation; no duplicates shown.
- Highly available; tolerate gateway failures transparently.

## 2. Estimates

- 500M × 40 / 10⁵ ≈ **200k messages/s** average, ~500k peak.
- 100 B per text message → 2 TB/day → ~730 TB/year (+ replication) → wide-column store.
- ~150M concurrent connections at peak → at 100k connections per gateway → **~1,500 gateway servers**.

## 3. Connection protocol

**WebSocket** for online clients (bidirectional, low overhead), with heartbeats; fall back to long polling; **APNs/FCM push** when the app is backgrounded. See [[realtime-communication]].

## 4. High-level design

```mermaid
flowchart TB
  A[Sender device] <-->|WebSocket| G1[Gateway 1]
  B[Recipient device] <-->|WebSocket| G2[Gateway 2]
  G1 --> MS[Message service]
  MS --> ID[Sequence per conversation]
  MS --> DB[(Messages: Cassandra, partition = conversation_id)]
  MS --> SESS[(Session registry: Redis userId → gateway, devices)]
  MS --> RT[[Per-gateway delivery queues / pub-sub]]
  RT --> G2
  MS --> PUSH[Push service → APNs/FCM]
  MS --> GRP[(Group membership)]
  A -. media .-> UP[Media service → S3 + CDN]
```

## 5. Message flow (1:1)

```mermaid
sequenceDiagram
  participant A as Alice
  participant G1 as Gateway 1
  participant M as Message service
  participant DB as Cassandra
  participant G2 as Gateway 2
  participant B as Bob
  A->>G1: send {clientMsgId, convId, text}
  G1->>M: forward
  M->>M: dedupe clientMsgId, assign seq per conversation
  M->>DB: persist (convId, seq)
  M-->>A: ACK (sent ✓, serverMsgId, seq)
  M->>G2: route (Bob online on G2)
  G2->>B: deliver
  B-->>M: delivered receipt (✓✓)
  Note over M,B: if Bob offline → store + push notification, Bob syncs on reconnect
```

1. Client generates a `clientMsgId` (UUID) — retries reuse it → server dedupes.
2. Message service assigns a **per-conversation sequence number** and persists **before** acknowledging (durability first).
3. Look up the recipient's active sessions in the registry; publish to each device's gateway.
4. Offline → enqueue push notification; message waits in storage.

## 6. Data model

```text
messages:  PRIMARY KEY ((conversation_id, bucket), seq)   -- clustering by seq DESC
           columns: message_id, sender_id, type, body/media_ref, created_at
conversations: conversation_id, type (1:1 | group), members…
user_conversations: PRIMARY KEY (user_id, last_activity DESC) → conversation_id, last_read_seq, unread_count
```

- Partition by `conversation_id` so a chat's history is one partition read; add a **time bucket** (e.g. month) for very active groups to bound partition size.
- `last_read_seq` per user per conversation drives read receipts and unread counts.

## 7. Deep dives

### Ordering
Per-conversation sequence numbers from a single writer per conversation (route a conversation to one message-service partition via consistent hashing, or use an atomic counter `INCR conv:{id}:seq` in Redis/a DB). Clients render by `seq`, not by device clock. Global ordering across conversations isn't needed.

### Offline sync and multi-device
Each device tracks the **last seq it has per conversation** (or a per-user inbox cursor). On reconnect: "give me everything after X" → server streams missing messages. This also fixes anything lost during gateway failover. Devices of the same user each have sessions in the registry; messages fan out to all.

### Group messages
- Small/medium groups: **fan-out on write** to each member's delivery path (store once per conversation, deliver per member).
- Large groups/channels (Slack, Telegram channels): store once; members pull on open; push only to online members or mentions.

### Receipts and presence
- Delivered/read receipts are just tiny messages back to the sender, also updating `last_read_seq`; batch them.
- **Presence:** gateway heartbeats update `presence:{user} = online, TTL 30s` in Redis; publish presence changes only to contacts who are currently online and have the chat open (presence fan-out is expensive — throttle it).

### Media
Upload to object storage with a presigned URL; send a message containing the media reference + thumbnail; recipients download via CDN.

### End-to-end encryption (mention)
Signal protocol: keys stay on devices; the server only routes ciphertext, so server-side search/moderation isn't possible — design implication worth stating.

## 8. Failure handling

- Gateway crash → clients reconnect (backoff + jitter) to another gateway; sync from last seq closes gaps.
- Message service is stateless; Kafka/queues between components absorb spikes.
- Cassandra with RF=3, `LOCAL_QUORUM` writes → no loss on a node failure.
- Push providers fail → retry; the message is still stored and synced on next open.

## 9. Follow-ups

- *Why not HTTP polling?* Latency + wasted requests at 150M users.
- *How to find which server holds the user's connection?* Session registry in Redis (userId → gatewayId, device), TTL-refreshed by heartbeats.
- *Message search?* Server-side index (if not E2E) via async indexing into Elasticsearch; with E2E, on-device search.

> [!INTERVIEW] Nail: **WebSocket gateways + session registry**, **persist-then-ack with client message ids**, **per-conversation sequence numbers**, and **sync-from-last-seq** for offline/multi-device. Those four answer most follow-ups.
