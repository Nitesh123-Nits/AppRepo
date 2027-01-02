-- 1. Expand. Instant, but it still needs a lock, so give up quickly and let the job retry.
SET lock_timeout = '2s';
ALTER TABLE customer ADD COLUMN phone_e164 text;
ALTER TABLE customer ADD CONSTRAINT customer_phone_e164_format
    CHECK (phone_e164 ~ '^\+[1-9][0-9]{7,14}$') NOT VALID;

-- 2. Release code that writes both columns.

-- 3. Backfill. Run until it updates nothing, committing after each batch and passing the last id seen.
WITH batch AS (
    SELECT id FROM customer
    WHERE id > 0 AND phone_e164 IS NULL AND phone ~ '^[6-9][0-9]{9}$'
    ORDER BY id LIMIT 5000
)
UPDATE customer c SET phone_e164 = '+91' || c.phone
FROM batch WHERE c.id = batch.id;

-- 4. Validate without blocking writes.
ALTER TABLE customer VALIDATE CONSTRAINT customer_phone_e164_format;

-- 5. Release code that reads only phone_e164, then code that no longer writes phone.

-- 6. Contract.
ALTER TABLE customer DROP COLUMN phone;
