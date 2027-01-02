# Dispatch

## Plan, then promise

The planner answers "who would be best?" from a snapshot. The assignment answers "is it still possible?" in a transaction. Keep them apart, and either can change without the other.

```mermaid
sequenceDiagram
    participant P as Planner
    participant D as Dispatch
    participant C as Courier
    P->>D: parcel 7: best are A, B, C
    D->>D: lock parcel, then A. Room? Offer, 2 minutes
    D->>C: push to A
    alt accepts in time
        C->>D: accept
    else rejects or silent
        D->>D: expire, offer to B
    end
```

Each rule has a mechanism in the template:

| Rule | Mechanism |
|---|---|
| One live offer or job per parcel | Partial unique index on the live states |
| Not more parcels than fit | Lock on the courier's row, then count |
| Not more cash than allowed | The same lock, sum of cash held and cash to come |
| Accept or expire, never both | Conditional updates with the time in the condition |
| Repeated tap on accept | Success if this courier already has it |

Counting without the lock lets two offers both see four of five. Keep a stored counter only if you must, since it drifts.

Push messages get lost, so the app also *asks* for its offers when it opens and every so often. An offer's end is decided by the server. The app's countdown is decoration.

## On demand

- Search cheaply for candidates (cell or radius), then get **road time** for the best ten or twenty. Straight-line distance is wrong at rivers and motorways.
- Offer one by one (calm, slower) or to a few at once (faster, but couriers lose races and get annoyed). With several at once the unique index still decides.
- Waiting some seconds to collect jobs and couriers, then matching them together, beats greedy one-by-one matching when it is busy. When it is quiet it only adds delay.
- Rejection costs nothing by itself. If couriers are punished for it, they accept and then cancel, which is worse.
- After several rounds without a taker: raise pay, widen the area, tell the customer. Set the limit, and do not loop for ever.

## Scheduled

The day's route is planned from the parcels *physically at the hub*, by scan and not by expectation. Freeze it before loading. Changes after that are explicit: add, remove, move a stop, each checked against capacity.

Balance by time and not by number of stops. Keep couriers in areas they know: a solver sees five minutes lost, and they save fifteen.

## Reassignment

A courier falls ill with 60 parcels in the van. Their holder is still that courier. Changing the assignment is not a handover: the parcels move by scans when they are met. Until then the system must show them as being with the first one.

## Availability

On shift, on break, offline and busy are different things. "No position for three minutes" often means a tunnel or a phone in power-saving mode, not a courier who left. Do not cancel jobs on that alone.

## Fairness

Whoever designs the matching decides incomes. Record why an offer went to someone (the inputs and the version of the rule), so that it can be explained. In a growing number of places it must be.
