---
id: notification-system
title: Design a Notification System (Push, SMS, Email)
level: Medium
companies: Amazon, Meta, Uber, Swiggy, Zomato, Flipkart, PhonePe, Atlassian
summary: Multi-channel notifications with templates, preferences, rate limits, retries, deduplication and delivery tracking.
---
## 1. Requirements

**Functional**
- Services send notifications to users via **push (APNs/FCM), SMS, email**, and in-app.
- Transactional (OTP, order shipped) and promotional (campaigns) notifications.
- Templates with localisation; user preferences and opt-outs; scheduling; delivery status tracking.

**Non-functional**
- Scale: ~10M notifications/day normally, campaigns of 50M+ in an hour.
- OTPs and transactional messages: low latency (seconds) and high priority — must not be stuck behind a marketing campaign.
- At-least-once delivery with **no user-visible duplicates**.
- Respect provider rate limits and user quiet hours / frequency caps.

## 2. API

```http
POST /v1/notifications
{
  "idempotencyKey": "order-123-shipped",
  "userId": "u42",
  "type": "ORDER_SHIPPED",              # maps to template + default channels + priority
  "channels": ["PUSH", "EMAIL"],        # optional override
  "data": { "orderId": "123", "eta": "Fri" },
  "sendAt": null
}
→ 202 { "notificationId": "n_9f1" }
```

## 3. High-level design

```mermaid
flowchart TB
  S[Producer services] --> API[Notification API]
  API --> V[Validate, dedupe by idempotency key, enrich]
  V --> PREF[(Preferences + device tokens + contact info)]
  V --> TPL[(Templates)]
  V --> SCH[Scheduler for sendAt / quiet hours]
  V --> QH[[Queue: high priority]]
  V --> QL[[Queue: bulk / marketing]]
  QH --> WP[Push workers] --> APNS[APNs / FCM]
  QH --> WS[SMS workers] --> SMSV[SMS providers]
  QL --> WE[Email workers] --> ESP[Email providers: SES / SendGrid]
  WP --> LOG[(Delivery log)]
  WS --> LOG
  WE --> LOG
  APNS -.receipts/webhooks.-> CB[Callback handler] --> LOG
```

## 4. Flow

1. Producer calls API (or publishes an event that a notification consumer maps to a notification).
2. **Dedupe** with the idempotency key (unique index / Redis `SET NX` with TTL).
3. **Resolve**: user preferences (opted out of marketing email?), quiet hours, frequency caps, device tokens, locale → render template.
4. Route per channel and priority to separate queues (Kafka topics or SQS queues): **transactional vs bulk lanes** so campaigns never delay OTPs.
5. Channel workers call providers with timeouts, retries + backoff, and **circuit breakers per provider**; fail over to a secondary SMS/email provider.
6. Record status: QUEUED → SENT → DELIVERED / FAILED / BOUNCED; provider callbacks update it.

## 5. Data model

```sql
notifications(id, user_id, type, idempotency_key UNIQUE, payload JSONB, priority, created_at)
deliveries(notification_id, channel, provider, status, attempts, provider_msg_id, updated_at)
user_preferences(user_id, channel, category, enabled, quiet_start, quiet_end, timezone)
devices(user_id, device_id, platform, push_token, last_seen)   -- many per user
templates(type, channel, locale, version, subject, body)
```

Delivery logs are high-volume and append-mostly → Cassandra/DynamoDB or partitioned Postgres with retention.

## 6. Deep dives

### Reliability and duplicates
- Queues give at-least-once; workers mark `deliveries` with a conditional update (`status = 'QUEUED' → 'SENDING'`) so a redelivered message for an already-sent notification is skipped.
- Pass a provider-side idempotency/dedupe id where supported.
- **DLQ** after N retries; alert on rising DLQ size.

### Rate limiting and throttling
- **Provider limits** (e.g. SMS throughput per sender id) → token bucket per provider in front of workers.
- **User frequency caps** (max 3 promotional pushes/day) → Redis counters per user per day.
- **Campaign pacing:** fan-out workers expand a segment (50M users) into per-user messages in batches, paced to provider capacity.

### Push specifics
- Device tokens expire/rotate: remove tokens when APNs/FCM report them invalid.
- Push is best-effort and may arrive late; important flows also create an **in-app inbox** entry the app syncs on open.

### Scheduling and quiet hours
- `sendAt` and quiet-hour deferrals go to a scheduler: a time-bucketed store (e.g. table keyed by minute) polled by workers, or a delay queue. See [[job-scheduler]].

## 7. Observability

Per channel/provider/type: send rate, delivery rate, latency (request → delivered), failure reasons, bounce/complaint rates (email reputation), opt-out rates for campaigns.

## 8. Follow-ups

- *Exactly one OTP SMS even on retries?* Idempotency key per OTP request + provider dedupe; short validity.
- *Multi-region?* Regional deployments, user's home region processes their notifications; providers are global.
- *Analytics?* Open/click tracking via tracking pixels/links → events → analytics.

> [!INTERVIEW] Make three points stand out: **separate priority lanes**, **preference + frequency-cap checks before sending**, and **dedupe + retries + provider failover** for reliability.
