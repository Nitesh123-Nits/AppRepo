# Carrier integrations

## One interface, honest differences

```java
interface Carrier {
    Quote quote(ShipmentRequest request);
    Booking book(ShipmentRequest request, String idempotencyKey);
    CancelResult cancel(String trackingNumber);      // may be refused or unknown
    List<CarrierEvent> eventsSince(Cursor cursor);
    Capabilities capabilities();                     // cash, pickup, labels, cancellation, webhooks
}
```

Ask for capabilities instead of `if (carrier == X)`. Do not invent what a carrier cannot do. Returning "cancelled" because their API has no answer leads to a parcel that arrives anyway.

## Status mapping

Each carrier has 50 to 200 codes, partly undocumented, and changes them without notice.

- The mapping is **data**: carrier, code, sub-code, to internal scan type and customer wording, with a version.
- Keep the raw code and text with each event.
- An unknown code is stored, does not change the status, and raises an alert that groups by code.
- The same code can mean different things by context: "returned" may be "back at the hub" or "back at the sender". Check it against real sequences.
- A corrected mapping must be able to replay the history. That is the second reason to keep raw events.

## Booking

Booking costs money and creates a real label, so a timeout is an **unknown**. Repeat only with an idempotency key that they honour. Otherwise look for it by your reference, or leave it to a cleanup job that finds orphans. Two labels for one order lead to two pickups and one angry warehouse.

Labels: store the file, as their link expires. Print sizes and formats (ZPL, PDF) differ. A reprint is the *same* number.

Pickup is a promise of its own, with a time window and failures. "Label created" for three days means that nobody came.

## Events in

- Webhook for speed, polling for certainty. Poll shipments that have not moved for longer than is normal, less often as they age, and stop at the end of their life.
- Verify the webhook's signature. If there is none: a secret address, an allow-list, and confirmation by an API call before anything that matters (delivered, returned).
- Times come in local time, often without a zone. Derive it from the event's place. A wrong zone gives events from the future, or in the wrong order.
- They have no event id, usually. Build one from tracking number, code, time and place. **Not** from the text, which changes.
- Tracking numbers are reused after months or years. Key by carrier, number and booking date.

## Choosing a carrier

Rules first (serves the address, takes cash, weight, promise), then score by price and by *measured* performance for that lane: first-attempt success, days, returns, damage. Store the reason. Spread volume so that one failure is not total, and be able to switch a carrier off in seconds.

## When a carrier is down

Bookings wait in a queue or go to the next carrier, by a stated rule on age. Tracking shows the last known state with its time. Limit calls for each carrier with its own pool, or the slow one takes the fast ones with it.
