# Marketplace, abuse and security

## Marketplace

- One checkout becomes one **order for each seller**, under a common parent. Each has its own status, cancellation, invoice and return policy.
- Commission is computed on the values at purchase and *stored*, with the rate that applied. A return reverses it by the stored share.
- **Payout** is a statement for each seller and period: sales, less commission, fees, returns, tax withheld, and adjustments. Each line refers to its source. Pay only after the return period, or keep a reserve, otherwise you are chasing sellers for money already paid out.
- A seller can end up owing you. Carry a negative balance forward.
- Seller balances are owed to others. Keep them in a double-entry ledger. The `banking` skill in this repository covers it. In many countries holding this money requires a licence or a licensed partner.
- Changing a seller's bank account is the classic attack: strong authentication, notice to the old contact, and a waiting period.
- Several sellers for one product: which offer is shown first is a ranking decision that rules may require you to explain. Store why.

## Access

- Order, invoice, address, return: the customer from the token is part of each query, and the answer to a foreign id is 404. Guest order pages need a long random token, not order number and postcode alone.
- Sellers see only their own order lines, and of the customer only what delivery needs, for as long as it is needed.
- Every seller endpoint filters by seller from the token. A `sellerId` parameter that is trusted is the most common marketplace leak.

## Fields the client must not control

Price, discount, total, shipping cost, seller, status, customer id, "is paid". Bind requests to a narrow DTO, not to the entity, and reject unknown fields. Quantity must be positive and limited: a quantity of -1 lowers the total of the basket.

## Abuse

| Pattern | Defence |
|---|---|
| Card testing: many small payments with stolen cards | Rate limits by card, device and network, a challenge, alerts on the decline rate |
| Coupon farming with many accounts | Unique use, signals across accounts, benefits after the return period |
| Return fraud: empty box, worn or swapped goods | Weight at each scan, serial numbers, inspection before large refunds |
| "Not received" claims | Delivery proof, and history of customer *and* courier |
| Account takeover, then stored cards or credit used | New device plus new address needs fresh authentication |
| Bots buying limited stock | Waiting room, limits, review. See `flash-sales.md` |
| Scraping | Rate limits. Do not rely on hiding data that the page needs |
| Hoarding: reserving stock without paying | Short expiry, limits on open orders for each customer |

Refusing automatically has victims too. Give a way to appeal, and measure wrongly refused orders.

## Personal data

Addresses and phone numbers go to couriers and sellers: share the least, use masked numbers where possible, and remove them after the need ends, except for what tax law requires. Analytics gets ids, not contact data. A right to erasure meets a duty to keep invoices: anonymise the account and keep the invoice.

## Admin

Refunds above a limit, price changes, stock adjustments, coupon creation and seller payouts: role, reason, record, and a second person for large ones. A coupon of 100% created by a stolen admin session is a real incident type.
