# Catalogue and search

## Product model

```
Product (T-shirt "Basic")  1 --- n  Variant = SKU (blue, M)  1 --- n  Offer (seller, price)
                                                             1 --- n  Stock (location)
```

- The **SKU** is what is stocked, priced, ordered and returned. The product only groups. Orders refer to SKUs.
- A bundle is sold as one and stocked as several. Its availability is that of its scarcest part, and it is reserved by its parts.
- Attributes differ by category. Keep common, queried ones as columns, and the rest as validated JSON with a schema for each category. One table of name and value rows for everything makes each query painful.
- Never delete a SKU that was sold. Mark it as discontinued. Never reuse its code.
- Units matter: 500 g and 0.5 kg must compare as equal, and prices per unit are mandatory in some places.

## Reads

| Data | May be stale for | Checked again at |
|---|---|---|
| Name, images, description | Minutes | - |
| Price | Seconds to minutes | Checkout |
| "In stock" | Seconds to minutes | Checkout |
| "Only 2 left" | Should be true when shown | Checkout |

- Cache by SKU and version, and invalidate through events *plus* a time limit, because events get lost.
- A popular key that expires sends all readers to the database at once. Let one refresh while the others get the old value, and spread expiry times.
- Do not cache a personalised price under a shared key. Another customer will see it.
- Pages of a list: use a cursor (`WHERE (rank, id) > (?, ?)`), not a deep `OFFSET`.
- N+1 queries on listing pages (price, stock and image for each item) are the most common cause of a slow shop. Fetch in batches.

## Search

- The index is a **copy**. Feed it from an outbox or change stream, with the row's version, so that an old event cannot overwrite a newer one. Be able to rebuild it from scratch: build a new index, compare the counts, then switch the alias.
- Index availability as a few levels (in stock, low, out), not as a number. Otherwise each sale is an index update.
- Order by relevance, then business factors. Mark paid placement as such in the *data*, so that the interface cannot forget it.
- Return ids from search and load price and stock from their owners in one batch, or accept a stated delay.
- Zero results: relax filters step by step, and say so. Log these queries, for they show what to buy and which synonyms are missing.

## Imports

Sellers and suppliers send files. Validate row by row, report errors with the line number, and apply good rows. Handle a full file and a change file differently: a missing row in a full file may mean "discontinued", so stop if more than a few percent would vanish. Images come from other people's addresses: fetch them with a size limit, a type check and no access to internal hosts (SSRF).

## Reviews

Mark verified purchases, allow one per customer and product, keep moderation decisions with reasons. The average shown must be computed from what is published. Never generate or seed reviews.
