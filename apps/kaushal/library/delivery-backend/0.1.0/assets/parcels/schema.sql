-- Parcels, courier assignments, cash and positions. PostgreSQL 13+. Money is BIGINT minor units.

CREATE TABLE courier (
    id               uuid PRIMARY KEY,
    active           boolean NOT NULL DEFAULT true,
    max_parcels      int NOT NULL CHECK (max_parcels > 0),
    cash_limit_minor bigint NOT NULL CHECK (cash_limit_minor >= 0)
);

CREATE TABLE parcel (
    id            uuid PRIMARY KEY,
    client_id     text NOT NULL,
    reference     text NOT NULL,
    cod_minor     bigint NOT NULL DEFAULT 0 CHECK (cod_minor >= 0),
    status        text NOT NULL DEFAULT 'CREATED' CHECK (status IN
                  ('CREATED', 'IN_TRANSIT', 'AT_HUB', 'OUT_FOR_DELIVERY', 'ATTEMPT_FAILED',
                   'DELIVERED', 'RETURNING', 'RETURNED', 'LOST')),
    -- Who answers for the parcel right now: 'SENDER', 'HUB:<code>', 'COURIER:<id>' or 'RECIPIENT'.
    holder        text NOT NULL DEFAULT 'SENDER',
    attempts      int NOT NULL DEFAULT 0,
    last_event_at timestamptz,
    created_at    timestamptz NOT NULL DEFAULT now(),
    UNIQUE (client_id, reference)
);
-- Finds parcels that nobody has scanned for a while.
CREATE INDEX parcel_silent_idx ON parcel (last_event_at) WHERE status NOT IN ('DELIVERED', 'RETURNED', 'LOST');

-- Everything that was reported, also what came late or made no sense.
CREATE TABLE parcel_event (
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    parcel_id    uuid NOT NULL REFERENCES parcel (id),
    source       text NOT NULL,
    -- Made on the device when the scan happens, so that an offline upload can be repeated.
    event_id     text NOT NULL,
    type         text NOT NULL,
    occurred_at  timestamptz NOT NULL,
    received_at  timestamptz NOT NULL,
    holder       text,
    proof        text,
    outcome      text NOT NULL CHECK (outcome IN ('APPLIED', 'LATE', 'CONFLICT')),
    needs_review boolean NOT NULL,
    UNIQUE (source, event_id)
);
CREATE INDEX parcel_event_parcel_idx ON parcel_event (parcel_id, occurred_at, id);
CREATE INDEX parcel_event_review_idx ON parcel_event (received_at) WHERE needs_review;

CREATE TABLE assignment (
    id         uuid PRIMARY KEY,
    parcel_id  uuid NOT NULL REFERENCES parcel (id),
    courier_id uuid NOT NULL REFERENCES courier (id),
    status     text NOT NULL DEFAULT 'OFFERED'
               CHECK (status IN ('OFFERED', 'ACCEPTED', 'REJECTED', 'EXPIRED', 'DONE')),
    expires_at timestamptz NOT NULL
);
CREATE UNIQUE INDEX one_live_assignment_per_parcel ON assignment (parcel_id)
    WHERE status IN ('OFFERED', 'ACCEPTED');
CREATE INDEX assignment_courier_idx ON assignment (courier_id) WHERE status IN ('OFFERED', 'ACCEPTED');

CREATE TABLE cash_deposit (
    id             uuid PRIMARY KEY,
    courier_id     uuid NOT NULL REFERENCES courier (id),
    deposit_ref    text NOT NULL UNIQUE,
    expected_minor bigint NOT NULL,
    counted_minor  bigint NOT NULL CHECK (counted_minor >= 0),
    created_at     timestamptz NOT NULL DEFAULT now()
);

-- Cash taken at the door. The courier owes due_minor until a deposit covers it.
CREATE TABLE cod_collection (
    parcel_id       uuid PRIMARY KEY REFERENCES parcel (id),
    courier_id      uuid NOT NULL REFERENCES courier (id),
    due_minor       bigint NOT NULL CHECK (due_minor > 0),
    collected_minor bigint NOT NULL CHECK (collected_minor >= 0),
    deposit_id      uuid REFERENCES cash_deposit (id)
);
CREATE INDEX cod_collection_open_idx ON cod_collection (courier_id) WHERE deposit_id IS NULL;

-- Only the latest position. Keep a history elsewhere, and not for long.
CREATE TABLE courier_position (
    courier_id  uuid PRIMARY KEY REFERENCES courier (id),
    latitude    double precision NOT NULL CHECK (latitude BETWEEN -90 AND 90),
    longitude   double precision NOT NULL CHECK (longitude BETWEEN -180 AND 180),
    recorded_at timestamptz NOT NULL
);

CREATE FUNCTION reject_history_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION '% on % is not allowed: history is append-only', TG_OP, TG_TABLE_NAME
        USING ERRCODE = '42501';
END $$;
CREATE TRIGGER parcel_event_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON parcel_event
    FOR EACH STATEMENT EXECUTE FUNCTION reject_history_change();
