CREATE TABLE outbox_event (
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    event_id     uuid        NOT NULL UNIQUE,
    aggregate_id text        NOT NULL,
    event_type   text        NOT NULL,           -- 'ordering.order-placed.v1'
    payload      jsonb       NOT NULL,
    created_at   timestamptz NOT NULL DEFAULT now(),
    published_at timestamptz
);
CREATE INDEX outbox_unpublished ON outbox_event (id) WHERE published_at IS NULL;

-- Publisher, in one transaction: claim, send, wait for the broker's acknowledgement, mark, commit.
-- A crash after sending repeats the event, so consumers must ignore duplicates.
-- SKIP LOCKED lets several publishers run, but then order per aggregate is not guaranteed.
-- Run one active publisher (or one per partition of aggregate_id) where order matters.
SELECT id, event_id, aggregate_id, event_type, payload
FROM outbox_event WHERE published_at IS NULL
ORDER BY id LIMIT 100 FOR UPDATE SKIP LOCKED;

-- Consumer: in the same transaction as the effect. No inserted row means it was already handled.
CREATE TABLE processed_event (
    consumer     text        NOT NULL,
    event_id     uuid        NOT NULL,
    processed_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (consumer, event_id)
);
INSERT INTO processed_event (consumer, event_id)
VALUES ('billing', '7f9c24e5-2c1b-4f0e-9a57-0d6b7c0b1a11')
ON CONFLICT DO NOTHING;
