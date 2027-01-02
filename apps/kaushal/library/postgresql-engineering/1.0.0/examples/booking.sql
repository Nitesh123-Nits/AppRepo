CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE booking (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    room_id     bigint      NOT NULL,
    customer_id bigint      NOT NULL,
    during      tstzrange   NOT NULL,
    status      text        NOT NULL DEFAULT 'HELD',
    price_minor bigint      NOT NULL,
    created_at  timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT booking_status_known   CHECK (status IN ('HELD', 'CONFIRMED', 'CANCELLED')),
    CONSTRAINT booking_price_positive CHECK (price_minor > 0),
    CONSTRAINT booking_has_length     CHECK (NOT isempty(during)),
    -- No two live bookings of one room may overlap, whatever the application does.
    CONSTRAINT booking_no_overlap EXCLUDE USING gist (room_id WITH =, during WITH &&) WHERE (status <> 'CANCELLED')
);

-- "My bookings, newest first": equality column, then the sort columns.
CREATE INDEX booking_customer_created_idx ON booking (customer_id, created_at DESC, id DESC);

-- Keyset paging: pass the last row of the previous page.
SELECT id, room_id, during, status
FROM booking
WHERE customer_id = 42 AND (created_at, id) < ('2027-01-02T00:00:00Z', 9000)
ORDER BY created_at DESC, id DESC
LIMIT 20;
