# Routing and ETA

## Do not write the solver

Vehicle routing with time windows is NP-hard, and good solvers exist: OR-Tools, Timefold, VROOM, or a service. Your work is the *model*: what counts, what is forbidden, and what the answer means.

| Hard: must hold | Soft: costs something |
|---|---|
| Capacity in weight and volume | Total time and distance |
| Shift length and legal breaks | Late against a preferred window |
| Vehicle fits (cold chain, height, licence) | Change from yesterday's area |
| Pickup before its delivery | Uneven load between couriers |
| Promised time windows, if truly promised | |

If too much is hard, there is no solution, and the solver says only that. Make windows soft with a high cost, and *report* which ones are broken.

Give it a time limit and take the best answer found. Start from the previous plan, so that a small change does not reshuffle everybody's day.

## Travel times

- A matrix for n stops has n x n entries. 200 stops are 40,000. Self-hosted OSRM, Valhalla or GraphHopper makes that affordable. Paid APIs charge by element and often forbid storing results, so read the terms.
- Time depends on the hour. At least use separate matrices for peak and off-peak.
- **Service time** at the door (parking, stairs, waiting, signature) is often longer than the drive. Learn it by building type and area from your own scans. It is the cheapest improvement there is.

## Distances

Haversine is a straight line. Multiply by a factor for a rough guess (1.2 to 1.5, depending on the city), and never use it for pay or for a promise. In SQL use the `geography` type or a suitable projection. Degrees are not metres: a "radius" of 0.01 degrees is an ellipse.

PostGIS and GeoJSON take **longitude first**. Most people say latitude first. A swapped pair lands in another country, so check coordinates against the service area on entry.

## ETA

```
ETA = now + remaining drive + remaining service times + expected waiting
```

- Give a **window**, and derive its width from past errors. "14:10 to 14:40" kept is better than "14:23" missed.
- Recalculate on events (stop finished, traffic, order changed), not on each position.
- Do not let it jump. Tell the customer only when it moves by more than some minutes or leaves the window. Going back and forth destroys trust faster than being late.
- Keep the first promise and each later one. Measure the error at booking, at departure and at ten minutes before.
- With an old position, say so, or widen the window. Do not calculate precisely from a point 15 minutes old.

## Geofences

Arrival by position is a hint. GPS in cities is off by tens of metres, so use a radius with a delay and different limits for entering and leaving. Do not mark anything delivered because someone was near.
