-- Every query must return zero rows. Run them daily and alert on any row.
-- These prove that our own books agree. Agreement with the provider needs their file as well.

-- check: holding_drift (units differ from the sum of unit transactions)
SELECT investor_id, instrument_id, h.units AS cached, t.units AS computed
FROM holding h
FULL JOIN (SELECT investor_id, instrument_id, sum(units) AS units
           FROM unit_transaction GROUP BY investor_id, instrument_id) t USING (investor_id, instrument_id)
WHERE h.units IS DISTINCT FROM t.units;

-- check: reserved_drift (reserved units differ from open redemptions)
SELECT h.investor_id, h.instrument_id, h.reserved_units AS cached, coalesce(sum(r.units), 0) AS computed
FROM holding h
LEFT JOIN redemption r ON r.investor_id = h.investor_id AND r.instrument_id = h.instrument_id
                      AND r.status = 'REQUESTED'
GROUP BY h.investor_id, h.instrument_id, h.reserved_units
HAVING h.reserved_units <> coalesce(sum(r.units), 0);

-- check: allotment_mismatch (allotted without units, or units without an allotted order)
SELECT o.id AS order_id, o.status, t.source_id
FROM (SELECT * FROM investment_order WHERE status = 'ALLOTTED') o
FULL JOIN (SELECT * FROM unit_transaction WHERE type = 'PURCHASE') t ON t.source_id = o.id
WHERE o.id IS NULL OR t.source_id IS NULL;

-- check: refund_mismatch (money owed without a refund, or a refund nobody owes)
SELECT o.id AS order_id, o.status, r.status AS refund_status
FROM investment_order o
LEFT JOIN refund r ON r.order_id = o.id
WHERE (o.status = 'REFUND_PENDING') <> (r.status IS NOT DISTINCT FROM 'PENDING')
   OR (o.status = 'REFUNDED') <> (r.status IS NOT DISTINCT FROM 'CONFIRMED');
