-- Every query must return zero rows. Run them at end of day and alert on any row.
-- For a consistent answer under load, run all three in one REPEATABLE READ transaction.

-- check: balance_drift (cached balance differs from the sum of postings)
SELECT a.id, a.code, a.balance_minor AS cached, coalesce(p.total, 0) AS computed
FROM ledger_account a
LEFT JOIN (SELECT p.account_id,
                  sum(CASE WHEN p.side = acc.normal_side THEN p.amount_minor ELSE -p.amount_minor END) AS total
           FROM posting p JOIN ledger_account acc ON acc.id = p.account_id
           GROUP BY p.account_id) p ON p.account_id = a.id
WHERE a.balance_minor <> coalesce(p.total, 0);

-- check: trial_balance (total debits differ from total credits)
SELECT currency, sum(CASE side WHEN 'DEBIT' THEN amount_minor ELSE -amount_minor END) AS difference
FROM posting
GROUP BY currency
HAVING sum(CASE side WHEN 'DEBIT' THEN amount_minor ELSE -amount_minor END) <> 0;

-- check: hold_drift (held amount differs from the sum of active holds)
SELECT a.id, a.code, a.held_minor AS cached, coalesce(h.total, 0) AS computed
FROM ledger_account a
LEFT JOIN (SELECT account_id, sum(amount_minor) AS total
           FROM account_hold WHERE status = 'ACTIVE' GROUP BY account_id) h ON h.account_id = a.id
WHERE a.held_minor <> coalesce(h.total, 0);
