-- Every query must return zero rows. Run them daily and alert on any row.

-- check: attempt_drift (attempts differ from the failed attempts on record)
SELECT p.id, p.attempts AS cached, count(e.id) AS computed
FROM parcel p LEFT JOIN parcel_event e ON e.parcel_id = p.id AND e.type = 'ATTEMPT_FAILED'
GROUP BY p.id, p.attempts
HAVING p.attempts <> count(e.id);

-- check: cash_missing (a delivered parcel with cash due and no collection, or the reverse)
SELECT p.id, p.status, p.cod_minor, c.due_minor
FROM parcel p LEFT JOIN cod_collection c ON c.parcel_id = p.id
WHERE (p.status = 'DELIVERED' AND p.cod_minor > 0) <> (c.parcel_id IS NOT NULL)
   OR c.due_minor <> p.cod_minor;

-- check: assignment_on_finished_parcel
SELECT a.id, a.parcel_id, p.status
FROM assignment a JOIN parcel p ON p.id = a.parcel_id
WHERE a.status IN ('OFFERED', 'ACCEPTED') AND p.status IN ('DELIVERED', 'RETURNED', 'LOST');

-- check: courier_overloaded
SELECT c.id, c.max_parcels, count(*) AS live
FROM courier c JOIN assignment a ON a.courier_id = c.id AND a.status IN ('OFFERED', 'ACCEPTED')
GROUP BY c.id, c.max_parcels
HAVING count(*) > c.max_parcels;

-- check: deposit_drift (a deposit differs from the collections it covers)
SELECT d.id, d.expected_minor, sum(c.due_minor) AS covered
FROM cash_deposit d LEFT JOIN cod_collection c ON c.deposit_id = d.id
GROUP BY d.id, d.expected_minor
HAVING d.expected_minor IS DISTINCT FROM sum(c.due_minor);

-- check: finished_holder (a finished parcel is still held by us, or an open one by the recipient)
SELECT id, status, holder FROM parcel
WHERE (status = 'DELIVERED') <> (holder = 'RECIPIENT')
   OR (status = 'RETURNED' AND holder <> 'SENDER');
