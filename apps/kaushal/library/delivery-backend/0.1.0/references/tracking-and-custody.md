# Tracking and custody

## Status

```mermaid
stateDiagram-v2
    [*] --> CREATED
    CREATED --> IN_TRANSIT: picked up
    IN_TRANSIT --> AT_HUB
    AT_HUB --> IN_TRANSIT: line haul
    AT_HUB --> OUT_FOR_DELIVERY
    OUT_FOR_DELIVERY --> DELIVERED
    OUT_FOR_DELIVERY --> ATTEMPT_FAILED
    ATTEMPT_FAILED --> OUT_FOR_DELIVERY
    ATTEMPT_FAILED --> AT_HUB
    ATTEMPT_FAILED --> DELIVERED: second try on the same trip
    AT_HUB --> RETURNING
    ATTEMPT_FAILED --> RETURNING
    RETURNING --> RETURNED
    IN_TRANSIT --> LOST
    LOST --> AT_HUB: found
    DELIVERED --> [*]
    RETURNED --> [*]
```

Be **lenient in the middle and strict at the end**. People forget scans, so a parcel may go from created straight to a hub. A machine that rejects this blocks a parcel that is physically there. But nothing follows delivered.

Keep three vocabularies apart: scan types (what was reported), internal status (what we believe), and customer wording (what we say). One list for all three means that each new hub process changes the customer's page.

## Two times

| Field | From | Use |
|---|---|---|
| `occurred_at` | The device | Order, service times, customer page |
| `received_at` | The server | Audit, monitoring upload delay |

Device clocks are wrong. Limit times in the future to the time of receipt, or a phone that is a year ahead makes all later scans look old. Send the device's clock with each upload as well, so that the offset can be measured and corrected.

## What an event does

| Event is | Outcome |
|---|---|
| New and possible | Applied |
| A repeat of a known id | Nothing |
| Older than the last applied | Stored as late. A failed attempt still counts |
| Older, but says delivered or returned | Conflict: it contradicts what we have believed since |
| Impossible now (hub scan after delivery) | Conflict, to a person |
| Possible, but from another holder than recorded | Applied, and flagged as a gap |

`ParcelService.record` in the template does this under a lock on the parcel. Without it, two uploads both read the old state.

With Kafka, key by parcel id to get order *of arrival*. That is not order of occurrence, so the comparison is still needed.

## Custody

The holder answers "who has it?", and that is what decides a claim. A handover ideally has two scans: one gives, one receives. If there is only one, the **receiving** scan counts, because that person has the parcel in hand.

A difference between the expected and the actual giver is worth more than a status: it shows where parcels leave the chain.

## Hubs, bags and vehicles

- Parcels travel in bags, bags in vehicles. Scanning a bag moves everything *believed* to be in it. Mark these as derived events, so that a parcel found elsewhere is not a mystery.
- On opening a bag compare the expected with the scanned: missing and surplus are both exceptions.
- Do not write 5,000 parcel rows in one transaction because a truck arrived. Store the truck event, and expand it in batches that can be repeated.
- A manifest is a snapshot at departure. It does not change when the plan does.

## Silence

For each status and lane set a longest normal time without a scan. A job finds the parcels past it, tells the last holder, and later starts a trace. Only after the trace ends without result is a parcel declared lost, by a person or a stated rule. And a lost parcel can be found, so that must work too.

## Customer's page

- By an unguessable token, not by a sequential number. Show city, not street, to anyone who has only the number.
- Merge internal steps ("arrived", "sorted", "bagged") into one line.
- "Delayed" with a new date is better than an old date that silently passes.
- Notify at the few moments that need action: out for delivery, attempt failed, ready for collection, delivered. Late events must not send yesterday's news.
