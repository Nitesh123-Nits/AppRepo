---
id: idempotency
title: Idempotency and Exactly-Once Processing
summary: Why retries create duplicates, how idempotency keys and dedupe tables make operations safe, with Spring code.
---
An operation is **idempotent** if doing it twice has the same effect as doing it once. In distributed systems, retries are unavoidable — a client times out but the server did the work; a consumer crashes after processing but before committing its offset. Without idempotency, retries become **double charges, duplicate orders and double emails**.

## Naturally idempotent vs not

| Idempotent | Not idempotent |
|---|---|
| `PUT /users/42 {name}` (set) | `POST /payments` (create) |
| `DELETE /cart/items/7` | `UPDATE balance = balance - 100` |
| `UPDATE order SET status='SHIPPED' WHERE id=1 AND status='PACKED'` | `INSERT INTO ledger …` without unique key |
| Upsert by natural key | "Send email" |

Strategy: **turn non-idempotent operations into idempotent ones** by attaching a unique identifier and remembering what was already done.

## Idempotency keys for APIs

```mermaid
sequenceDiagram
  participant C as Client
  participant API as Payment API
  participant DB as DB
  C->>API: POST /payments (Idempotency-Key: K1)
  API->>DB: INSERT idem(K1, IN_PROGRESS) — unique
  API->>API: charge card
  API->>DB: UPDATE idem(K1) = DONE, response
  API--xC: response lost (timeout)
  C->>API: retry POST /payments (Idempotency-Key: K1)
  API->>DB: K1 exists, DONE
  API-->>C: same stored response (no second charge)
```

```java
@PostMapping("/payments")
public ResponseEntity<PaymentResponse> pay(@RequestHeader("Idempotency-Key") String key,
                                           @Valid @RequestBody PaymentRequest req,
                                           @AuthenticationPrincipal Jwt jwt) {
    String scope = jwt.getSubject() + ":" + key;
    String fingerprint = DigestUtils.sha256Hex(req.toString());
    Optional<IdempotencyRecord> existing = idemRepo.find(scope);
    if (existing.isPresent()) {
        IdempotencyRecord r = existing.get();
        if (!r.fingerprint().equals(fingerprint)) return ResponseEntity.unprocessableEntity().build(); // key reused for a different request
        if (r.status() == Status.IN_PROGRESS) return ResponseEntity.status(HttpStatus.CONFLICT).build();
        return ResponseEntity.status(r.httpStatus()).body(r.response());                               // replay
    }
    try {
        idemRepo.insert(scope, fingerprint, Status.IN_PROGRESS);   // unique constraint wins races
    } catch (DuplicateKeyException race) {
        return ResponseEntity.status(HttpStatus.CONFLICT).build();
    }
    PaymentResponse resp = paymentService.charge(req, key);        // pass key to the PSP too
    idemRepo.complete(scope, 201, resp);
    return ResponseEntity.status(201).body(resp);
}
```

Details that matter:
- Scope the key by user/merchant; store a **request fingerprint** to reject reuse with a different body.
- Keep records ≥ 24 h (longer than any client retry window); expire with TTL.
- Pass the key downstream (Stripe and most PSPs accept idempotency keys) so the whole chain is safe.
- Do the business write and the idempotency record in the **same DB transaction** when possible.

## Idempotent consumers

Message brokers deliver **at least once**. Make handlers idempotent:

1. **Dedupe table:** `processed_messages(message_id PRIMARY KEY)` inserted in the same transaction as the business change; duplicate insert → skip.
2. **Conditional / versioned updates:** `UPDATE … WHERE version = ?` or state-machine guards (`WHERE status = 'PENDING'`).
3. **Upserts by natural key** instead of inserts.
4. **Monotonic sequence per entity:** ignore events with a sequence ≤ last applied.

## "Exactly-once"

True exactly-once *delivery* is impossible over an unreliable network; what systems offer is **exactly-once processing effect**:

- **Kafka EOS:** idempotent producer (dedupes retries per partition via producer id + sequence) + transactions that atomically write output records and commit input offsets — exactly-once *within Kafka* (read → process → write to Kafka).
- Anything leaving Kafka (DB writes, HTTP calls, emails) still needs idempotent sinks.

> [!KEY] Formula to remember: **at-least-once delivery + idempotent processing = exactly-once effect.**
