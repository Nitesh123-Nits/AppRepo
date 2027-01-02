# Last mile

## Offline first

Basements, lifts and villages have no signal. The app must be able to finish a whole route without one.

- The route, with addresses, notes and rules, is loaded at the start.
- Each action is stored locally **with an id and a time made at that moment**, then shown as done. Uploading is separate.
- Upload in the background, in batches, repeatedly. The server answers for each event: applied, duplicate, late, conflict. Only then is it removed from the queue. One bad event must not block those behind it.
- Photos go separately, as they are large. The event carries the photo's id and hash. Alert when the event is there and the photo is still missing after some hours.
- The server may refuse what the app allowed. Decide what the courier then sees: usually nothing, and the office handles it.
- Old app versions live for months. Version the events, and accept old ones.
- What changes on the server during the day (cancelled, new phone number) reaches the app with the next contact. Until then the courier may deliver something cancelled, and that has to be a normal case.

## Proof

| Kind | Proves | Weak point |
|---|---|---|
| One-time code | The recipient agreed | Needs the recipient's phone. Couriers ask for it in advance |
| Photo | It was placed there | Old or wrong photo |
| Signature | Someone took it | Nobody can read it |
| Position and time | The device was near | GPS error, faked position |
| Name of a neighbour | Who has it | Must be told to the recipient |

Choose by value and risk, and combine for expensive goods. Proof belongs to one attempt, with its time and position.

**Codes.** Random, short-lived, limited attempts, stored as a keyed hash. Offline the app cannot check with the server. Options: give the app a keyed hash of the code for this route (then limit attempts in the app, since six digits can be tried out quickly on a stolen device), or accept it and check on upload. Say which risk is taken. Never show the code to the courier.

"Leave at the door" is the recipient's choice, recorded, and moves the risk. It is not a default.

## Failed attempts

- Reason from a short list (nobody home, refused, address not found, closed, no cash, not reached in time), and evidence that fits: a call made, a photo, a position.
- **"Not reached in time" is not an attempt.** Counting it against the customer sends parcels back that nobody tried to deliver.
- False attempts are common where couriers are measured by completion. Compare position, call record and time at the stop, and ask the *customer*. Look at patterns before accusing: a bad address produces the same data.
- Offer at once: another day, a pickup point, a neighbour, a corrected address. A message with these choices saves more second trips than any routing.
- After the agreed number of attempts the return starts, by a rule and with notice.

## Contact

Masked numbers in both directions, only while the delivery is open. Log that a call took place, not its content.

## Batches at one address

Ten parcels for one office are one stop with ten results. Accept them together, but keep an outcome for each. Some will be refused.

## Pickup points and lockers

The parcel's holder becomes the point. "Delivered" is when the *recipient* takes it, not when it reaches the locker. Track compartment size and free places as stock that is reserved, with an expiry when the recipient does not come.
