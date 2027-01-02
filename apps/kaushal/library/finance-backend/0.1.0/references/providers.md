# Providers

## Adapter

One interface in your language, one adapter for each provider. Provider codes, date formats and status words stop at the adapter. It returns a closed set: accepted, rejected with your reason, or **unknown**. An unmapped code is unknown and raises an alert. It is never a rejection, because that would trigger a refund.

Keep the raw request and response, masked, for disputes. Write down which mapping turned each raw status into which of yours.

Do not build a generic "provider framework" for the first provider. Write the second one, then extract what is really common.

## Calls

| Setting | Guidance |
|---|---|
| Timeout | Set both connect and read. Many client defaults are infinite |
| Retry | Reads: yes, with backoff and jitter. Writes: only with a key that the provider documents as deduplicated |
| Circuit breaker | On infrastructure errors and slow calls. Business rejections must not open it |
| Bulkhead | A pool for each provider, so that one slow registrar does not stop gold purchases |
| Rate limits | Shared across instances. Leave room for status enquiries, which matter most in an incident |

When the circuit is open, a paid order **waits** in `PAID`. It is not failed. Decide how long it may wait: beyond the cut-off the customer gets another price.

## Webhooks

1. Verify the signature on the raw bytes, with a constant-time comparison, and reject old timestamps.
2. Store it under the provider's event id. If they send none, derive a key from the reference, status and amount. Not from the whole body, which often has a changing timestamp.
3. Answer 2xx, then process.
4. **For anything that credits a customer, confirm with a status enquiry** if the webhook's authenticity is weak, or its amount or reference does not match your record.

Never trust status or amount from the browser's return from a payment page. The customer controls it. Show "checking" and wait for the server's news.

## Polling

Poll whatever is not final, faster when young and slower when old, up to a limit. Then alert. Select with `FOR UPDATE SKIP LOCKED`, or by a `next_check_at` column that is moved forward before the call. Polling the provider for a list ("all orders changed since") also finds the ones that you do not know about.

## Files

- Expect it, and alert when it is missing by its time. No file is not an empty file.
- Validate header, count and total before importing any row.
- Rows are keyed by file and line and by business reference. Files are resent, sometimes corrected.
- Import into a staging table, then pass each row through the same `apply` as the webhook does.
- A bad row is set aside, and the rest continues.
- Parse dates and decimals with an explicit format. `01/02/2027` is two different days.

## Sandbox and production differ

Sandboxes confirm at once, and never lose a reply, send twice or go down at 14:55. Build a fake provider that does all of it. Before launch, run small real transactions for each path, refunds included.

## Changing or losing a provider

Store which provider holds each order and holding. New orders can be routed elsewhere, but existing holdings stay where they are: selling gold bought from provider A means calling provider A, years later. Keep that adapter alive.
