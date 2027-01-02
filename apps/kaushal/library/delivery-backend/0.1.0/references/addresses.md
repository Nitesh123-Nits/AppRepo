# Addresses

A bad address is the most common cause of a failed delivery, and it is cheapest to fix at checkout.

## Store it in layers

| Layer | Example | Rule |
|---|---|---|
| What the customer typed | "opp. temple, 2nd lane, near Sharma store" | Never overwrite. The courier reads this |
| Structured parts | House, street, area, city, postcode, country | For sorting, tax and rules |
| Position | Latitude, longitude, **source and accuracy** | For routing |
| Learned | Door position from past deliveries, notes | For the next courier |

Copy the address onto the shipment. A customer who changes their address book does not move a parcel that is already on its way.

## Geocoding

- The result has a quality: rooftop, street, area, postcode centre. A postcode centre looks like any other coordinate and sends the courier to a field. Store the level, and route differently on it.
- Priority: a pin set by the customer, then the learned door position, then the geocoder.
- Cache by normalised address, as far as the provider's terms allow. Many forbid permanent storage.
- The best source is your own: the median position of successful deliveries at that address, without outliers. Mind that couriers sometimes press "delivered" in the van.

## Changes on the way

Allowed until a cut-off, usually before it goes out for delivery. Check serviceability and price again, need proof that it is really the recipient (redirecting parcels is a known fraud), and keep the old address in the history. If it is already sorted, it is a re-route with a new plan, not just an edit.

## Serviceability

"Do we deliver there, how, and by when?" depends on postcode or zone, service, weight, cash or not, and direction. Pickup and delivery are separate.

- Tables with effective dates, loaded into memory. Asked on every product page, so it must answer in a few milliseconds.
- Postcodes are strings: leading zeros, letters. They cover areas and change over time.
- Zones as polygons: use `ST_Covers`, since `ST_Contains` leaves out points on the edge. Decide what applies where zones overlap or leave a gap, and test for both when a map is uploaded.
- Copy the promise onto the shipment. Changing the table must not change past promises.

## Promised date

```
promise = cut-off check -> processing days -> transit days (lane) -> delivery days of the area
```

In the time zone and holiday calendar of *each place*: the hub's cut-off, the destination's working days. Show the date and not "2-3 days". Use a high percentile of what the lane really achieves, instead of what the contract says.

## Formats

Do not force one country's form on all. Some have no postcode, no street names, or write in the opposite order. Use the country's format for display and labels, and keep names and addresses in the original script beside any transliteration.
