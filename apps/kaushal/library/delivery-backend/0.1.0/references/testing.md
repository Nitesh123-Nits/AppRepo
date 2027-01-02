# Testing delivery systems

`tests/delivery` in this skill's repository shows the scan, dispatch, cash and position cases below as working JUnit, on PostgreSQL.

## Order of events

The strongest test: take one true story of a parcel, **shuffle** its events, repeat some, and feed them in.

Whatever the order: each event is stored once; attempts are counted correctly; nothing moves after delivered; the last status is that of the newest accepted event, *or* the parcel is flagged for review. Some orders cannot be resolved by a machine, and flagging is then the right result.

| Case | Passes when |
|---|---|
| Same scan 16 times at once | Applied once, one cash debt |
| Hub scan of 09:00 arrives after the 14:00 delivery | History only |
| Failed attempt uploaded in the evening | Counted, parcel not moved |
| Delivery uploaded after the parcel was declared lost | Conflict to a person |
| Device clock a year ahead | Later scans still work |
| Received from another hub than recorded | Applied and flagged |
| Delivered without proof | Refused |
| Scan after delivery | Conflict, no message to the customer |

## Dispatch

| Case | Passes when |
|---|---|
| 16 couriers offered the same parcel | One offer |
| 16 parcels offered to a courier with room for 5 | 5 offers |
| Accept at the moment of expiry | One of both, never both |
| Delivery and new offer at the same moment | No open job on a delivered parcel |
| Cash limit with cash held and cash to come | Refused above the limit |

## Cash

Short payment, deposit twice, deposit with a difference, delivery during the deposit. Afterwards each delivered cash parcel has exactly one debt, and each debt at most one deposit.

## The courier app

A simulated device with switches: no signal, upload answered but the reply lost, clock wrong, app killed in the middle, old version, storage full. After a whole route offline and one upload, the server must match the device.

## Maps and time

Coordinates swapped, on the edge of a zone, in no zone, across the date line. Time windows over midnight and over a clock change. Never call a real map service in a unit test: record answers once.

## Planning

Do not test that a solver finds the best answer. Test that the answer keeps the hard rules, for random inputs. Keep some real days as benchmarks, and compare cost and broken windows when the model changes.

## Load

Position updates are the volume, scans the value. Overload the first and check that the second still gets through.

## Check the tests

Remove the lock, the time comparison or the clock limit, and see the matching test fail. This repository's CI does that on each push.
