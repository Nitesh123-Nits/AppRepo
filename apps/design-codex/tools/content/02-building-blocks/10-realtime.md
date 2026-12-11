---
id: realtime-communication
title: Real-time Communication — Polling, Long Polling, WebSockets, SSE, Webhooks
summary: How servers push updates to clients, when to use which protocol, and how to scale millions of persistent connections.
---
Many products need the server to tell the client that something changed: a new chat message, a driver's location, a stock tick, a notification. The choices:

| Technique | Direction | How | Good for | Costs |
|---|---|---|---|---|
| Short polling | Client → server | Client asks every N seconds | Rare updates, simple dashboards | Wasted requests, latency up to N s |
| Long polling | Client → server (held) | Server holds the request until data or timeout, client re-requests | Near-real-time without new infra | One open request per client; reconnect churn |
| **Server-Sent Events (SSE)** | Server → client | One HTTP response streams `text/event-stream` events; auto-reconnect with `Last-Event-ID` | Feeds, notifications, live scores, LLM token streaming | One-way only; text only |
| **WebSocket** | Bidirectional | HTTP Upgrade → full-duplex frames over one TCP connection | Chat, multiplayer, collaborative editing, trading | Stateful connections, custom protocol, harder LB/scaling |
| Webhooks | Server → *another server* | HTTP POST callback to a registered URL | Payment events, Git push events, integrations | Receiver must be public, verify signatures, handle retries/duplicates |
| Mobile push (APNs/FCM) | Server → device | Via OS push service | App closed / backgrounded | Not guaranteed or ordered; payload limits |

## Scaling WebSockets

A persistent connection pins a user to one **gateway** server. The system must route a message to whichever server holds the recipient's connection.

```mermaid
flowchart TB
  A[User A] <--> G1[WS gateway 1]
  B[User B] <--> G2[WS gateway 2]
  G1 --> CS[Chat service]
  CS --> REG[(Presence / session registry: Redis userId → gatewayId)]
  CS --> BUS[[Pub/Sub or per-gateway queue]]
  BUS --> G2
```

1. On connect, gateway authenticates (token in the first message or query param), then records `userId → gatewayId` in Redis with a TTL refreshed by heartbeats.
2. To deliver to user B: look up B's gateway, publish to that gateway's channel/queue; the gateway writes to the socket.
3. If B is offline → persist the message and send a mobile push.

### Operational concerns
- **Connection count:** a tuned server holds ~50k–100k+ idle connections (memory per connection, file-descriptor limits, epoll/Netty).
- **Load balancing:** L4 or L7 with WebSocket support; use least-connections; long idle timeouts.
- **Heartbeats** (ping/pong every 20–30 s) to detect dead connections through NATs and proxies.
- **Reconnect storms:** when a gateway restarts, clients reconnect with **exponential backoff + jitter**; drain connections gracefully during deploys.
- **Delivery guarantees:** WebSocket gives none across reconnects — use message ids, client acks, and a "sync since last seen id" call on reconnect.

## SSE in Spring

```java
@GetMapping(path = "/notifications/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
public Flux<ServerSentEvent<Notification>> stream(@AuthenticationPrincipal Jwt jwt,
                                                  @RequestHeader(value = "Last-Event-ID", required = false) String lastId) {
    String userId = jwt.getSubject();
    return notificationService.replaySince(userId, lastId)            // missed while disconnected
        .concatWith(notificationService.live(userId))                  // then live
        .map(n -> ServerSentEvent.builder(n).id(n.id()).event("notification").build());
}
```

## Choosing quickly

- Only the server needs to push, over plain HTTP → **SSE**.
- Both sides send frequently with low latency → **WebSocket**.
- Updates every few minutes, or behind restrictive proxies → **polling / long polling**.
- Notifying another company's backend → **webhook** (HMAC-signed, retried, idempotent).
- App may be closed → **APNs/FCM push**, then the app syncs over HTTP.
