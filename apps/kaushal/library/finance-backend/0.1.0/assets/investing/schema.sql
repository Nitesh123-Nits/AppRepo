-- Investment orders placed with an outside provider. PostgreSQL 13+.
-- Money is BIGINT minor units. Units are NUMERIC, because funds and metals are fractional.

CREATE TABLE investment_order (
    id              uuid PRIMARY KEY,
    investor_id     uuid NOT NULL,
    instrument_id   text NOT NULL,
    client_order_id text NOT NULL,
    amount_minor    bigint NOT NULL CHECK (amount_minor > 0),
    currency        char(3) NOT NULL,
    status          text NOT NULL DEFAULT 'CREATED' CHECK (status IN
                    ('CREATED', 'PAYMENT_FAILED', 'EXPIRED', 'PAID', 'PLACING', 'PLACED',
                     'ALLOTTED', 'REFUND_PENDING', 'REFUNDED')),
    payment_id      text UNIQUE,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),
    UNIQUE (investor_id, client_order_id)
);
-- Finds stuck orders: anything not final, by age.
CREATE INDEX investment_order_open_idx ON investment_order (status, updated_at)
    WHERE status NOT IN ('ALLOTTED', 'REFUNDED', 'EXPIRED', 'PAYMENT_FAILED');

-- Everything we were told, including what we ignored or could not accept.
CREATE TABLE order_event (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id        uuid NOT NULL REFERENCES investment_order (id),
    source          text NOT NULL,
    source_event_id text NOT NULL,
    event           text NOT NULL,
    outcome         text NOT NULL CHECK (outcome IN ('APPLIED', 'IGNORED', 'CONFLICT')),
    from_status     text NOT NULL,
    to_status       text NOT NULL,
    recorded_at     timestamptz NOT NULL DEFAULT now(),
    UNIQUE (source, source_event_id)
);
CREATE INDEX order_event_order_idx ON order_event (order_id, id);

CREATE TABLE refund (
    order_id     uuid PRIMARY KEY REFERENCES investment_order (id),
    amount_minor bigint NOT NULL CHECK (amount_minor > 0),
    status       text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'CONFIRMED')),
    created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE holding (
    investor_id    uuid NOT NULL,
    instrument_id  text NOT NULL,
    units          numeric(20, 6) NOT NULL,
    reserved_units numeric(20, 6) NOT NULL DEFAULT 0,
    PRIMARY KEY (investor_id, instrument_id),
    CONSTRAINT reserved_within_units CHECK (reserved_units >= 0 AND reserved_units <= units)
);

CREATE TABLE redemption (
    id            uuid PRIMARY KEY,
    investor_id   uuid NOT NULL,
    instrument_id text NOT NULL,
    request_id    text NOT NULL,
    units         numeric(20, 6) NOT NULL CHECK (units > 0),
    status        text NOT NULL DEFAULT 'REQUESTED' CHECK (status IN ('REQUESTED', 'SETTLED', 'REJECTED')),
    UNIQUE (investor_id, request_id)
);

-- Why the holding is what it is. One row for each order or redemption that changed it.
CREATE TABLE unit_transaction (
    id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    investor_id   uuid NOT NULL,
    instrument_id text NOT NULL,
    type          text NOT NULL CHECK (type IN ('PURCHASE', 'REDEMPTION')),
    source_id     uuid NOT NULL,
    units         numeric(20, 6) NOT NULL,
    price         numeric(20, 6) NOT NULL CHECK (price > 0),
    trade_date    date NOT NULL,
    recorded_at   timestamptz NOT NULL DEFAULT now(),
    UNIQUE (type, source_id),
    CHECK ((type = 'PURCHASE' AND units > 0) OR (type = 'REDEMPTION' AND units < 0))
);
CREATE INDEX unit_transaction_holding_idx ON unit_transaction (investor_id, instrument_id, trade_date, id);

CREATE TABLE market_holiday (day date PRIMARY KEY);

CREATE TABLE sip_plan (
    id            uuid PRIMARY KEY,
    investor_id   uuid NOT NULL,
    instrument_id text NOT NULL,
    amount_minor  bigint NOT NULL CHECK (amount_minor > 0),
    currency      char(3) NOT NULL,
    -- The day the investor chose. Kept apart from next_due, so that 31 survives February.
    anchor_day    int NOT NULL CHECK (anchor_day BETWEEN 1 AND 31),
    next_due      date NOT NULL,
    end_date      date NOT NULL,
    status        text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'PAUSED', 'CANCELLED', 'COMPLETED'))
);
CREATE INDEX sip_plan_due_idx ON sip_plan (next_due) WHERE status = 'ACTIVE';

CREATE TABLE sip_instalment (
    plan_id        uuid NOT NULL REFERENCES sip_plan (id),
    due_date       date NOT NULL,
    execution_date date NOT NULL,
    order_id       uuid UNIQUE REFERENCES investment_order (id),
    -- MISSED means that its day passed while we were not running, so nothing was debited.
    status         text NOT NULL CHECK (status IN ('ORDERED', 'MISSED')),
    PRIMARY KEY (plan_id, due_date),
    CHECK ((status = 'ORDERED') = (order_id IS NOT NULL))
);

CREATE FUNCTION reject_history_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION '% on % is not allowed: history is append-only', TG_OP, TG_TABLE_NAME
        USING ERRCODE = '42501';
END $$;
CREATE TRIGGER order_event_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON order_event
    FOR EACH STATEMENT EXECUTE FUNCTION reject_history_change();
CREATE TRIGGER unit_transaction_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON unit_transaction
    FOR EACH STATEMENT EXECUTE FUNCTION reject_history_change();
