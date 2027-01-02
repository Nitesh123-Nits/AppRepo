# Privacy, safety and security

A delivery system knows where people live, when they are home, and where couriers are each minute. That deserves more care than most business data.

## Courier position

- Collect only during a shift, visibly, and stop with it. Test that it really stops when the app is closed, the phone restarts, or the shift ends without a tap.
- Store raw tracks for days, not years. For planning, keep totals without the person.
- The customer sees the courier only while theirs is among the **next** stops, not all morning. Otherwise anyone who orders something can follow a person around.
- Do not show the exact route after the last delivery, as it leads home.
- Coordinates in logs, URLs and analytics are position data as well.

## Recipient

- Tracking page by a long random token that ends after delivery. With only the tracking number: status and city.
- Couriers see the address and contact for today's route, and lose them after it. No export and no screenshots of lists.
- On labels, print what is needed. Use a masked phone number or a code.
- Proof photos show doors, faces and house numbers. Store them privately, give links that expire, and delete them after the claim period.
- "Not home" patterns, entry codes and notes such as "elderly, deaf" are sensitive. Limit who sees them, and give them an end date.

## Access

Each query is limited by the token: courier to own route, hub to own hub, sender to own shipments. Tracking numbers are guessable, so for everything beyond bare status they need a second factor such as the postcode, with a rate limit.

Devices get lost with a day's addresses on them. Encrypt local storage, allow remote sign-out, delete after upload.

## Fraud

| Pattern | Signal | Defence |
|---|---|---|
| False "delivered" | Position far away, old photo, code entered at the hub | Proof by risk, random calls to customers |
| False attempt | No call, no stop, many at closing time | As above. Fix the incentive too |
| Faked position | Mock provider, jumps, perfect accuracy, same track twice | A flag for review, not an automatic punishment |
| Redirecting parcels | Address change shortly after a login from a new device | Fresh confirmation by the recipient, cut-off |
| Fake delivery messages to customers | - | Never ask for payment or card data by a link in a message. Say so publicly |
| Cash held back | Growing age of open cash | Limit, daily deposit |
| Label reuse | Same number scanned at two places | Custody conflict |

A signal is not proof. GPS drifts, phones die, and people lose income over a wrong flag. Let a person decide, show the evidence, allow an answer.

## Safety

- No interaction with the app while driving. Voice or large buttons at a stop only.
- Do not calculate routes that need speeding. Use realistic service times, breaks and heat or storm rules.
- An emergency button that works with weak signal, and a person who answers.
- A courier may leave an unsafe delivery without a penalty, and the reason list must contain it.

## Goods

Forbidden and dangerous goods: declare at booking, check by category, keep the declaration. Medicine, alcohol and similar need age or prescription checks at the door as a recorded step, and a way to refuse.
