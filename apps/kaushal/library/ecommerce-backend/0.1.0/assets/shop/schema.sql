-- Stock, checkout and returns for a shop. PostgreSQL 13+. Money is BIGINT minor units.

-- Prices are rows with a start, never an UPDATE: discount claims must be provable later.
CREATE TABLE price_history (
    sku            text NOT NULL,
    price_minor    bigint NOT NULL CHECK (price_minor > 0),
    effective_from timestamptz NOT NULL,
    PRIMARY KEY (sku, effective_from)
);

CREATE TABLE stock (
    sku      text PRIMARY KEY,
    on_hand  int NOT NULL CHECK (on_hand >= 0),
    reserved int NOT NULL DEFAULT 0,
    CONSTRAINT reserved_within_stock CHECK (reserved BETWEEN 0 AND on_hand)
);

-- Why on_hand is what it is.
CREATE TABLE stock_movement (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    sku         text NOT NULL REFERENCES stock (sku),
    type        text NOT NULL CHECK (type IN ('RECEIPT', 'SALE', 'RETURN', 'ADJUSTMENT')),
    source_id   text NOT NULL,
    quantity    int NOT NULL CHECK (quantity <> 0),
    recorded_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (type, source_id, sku)
);

CREATE TABLE coupon (
    code           text PRIMARY KEY,
    discount_minor bigint NOT NULL CHECK (discount_minor > 0),
    minimum_minor  bigint NOT NULL DEFAULT 0,
    max_uses       int NOT NULL,
    uses           int NOT NULL DEFAULT 0,
    CONSTRAINT uses_within_limit CHECK (uses BETWEEN 0 AND max_uses)
);

CREATE TABLE shop_order (
    id             uuid PRIMARY KEY,
    customer_id    uuid NOT NULL,
    checkout_id    text NOT NULL,
    status         text NOT NULL DEFAULT 'PENDING_PAYMENT'
                   CHECK (status IN ('PENDING_PAYMENT', 'CONFIRMED', 'CANCELLED')),
    subtotal_minor bigint NOT NULL,
    discount_minor bigint NOT NULL CHECK (discount_minor >= 0),
    total_minor    bigint NOT NULL CHECK (total_minor > 0),
    coupon_code    text REFERENCES coupon (code),
    payment_id     text UNIQUE,
    expires_at     timestamptz NOT NULL,
    created_at     timestamptz NOT NULL DEFAULT now(),
    UNIQUE (customer_id, checkout_id),
    CHECK (total_minor = subtotal_minor - discount_minor),
    CHECK ((status = 'CONFIRMED') = (payment_id IS NOT NULL))
);
CREATE INDEX shop_order_expiry_idx ON shop_order (expires_at) WHERE status = 'PENDING_PAYMENT';

-- One use of a coupon per customer. Cancelling the order deletes the row and gives the use back.
CREATE TABLE coupon_use (
    coupon_code text NOT NULL REFERENCES coupon (code),
    customer_id uuid NOT NULL,
    order_id    uuid NOT NULL UNIQUE REFERENCES shop_order (id),
    PRIMARY KEY (coupon_code, customer_id)
);

-- Prices are copied here. An order never looks up today's price again.
CREATE TABLE order_line (
    order_id          uuid NOT NULL REFERENCES shop_order (id),
    sku               text NOT NULL REFERENCES stock (sku),
    quantity          int NOT NULL CHECK (quantity > 0),
    unit_price_minor  bigint NOT NULL CHECK (unit_price_minor > 0),
    discount_minor    bigint NOT NULL CHECK (discount_minor >= 0),
    paid_minor        bigint NOT NULL CHECK (paid_minor >= 0),
    returned_quantity int NOT NULL DEFAULT 0,
    PRIMARY KEY (order_id, sku),
    CHECK (paid_minor = unit_price_minor * quantity - discount_minor),
    CONSTRAINT returned_within_bought CHECK (returned_quantity BETWEEN 0 AND quantity)
);

-- Money owed to a customer. A separate worker pays it, using the id as its key.
CREATE TABLE refund (
    id           uuid PRIMARY KEY,
    order_id     uuid NOT NULL REFERENCES shop_order (id),
    reason       text NOT NULL CHECK (reason IN ('RETURN', 'PAID_AFTER_CANCELLATION', 'PAID_TWICE', 'WRONG_AMOUNT')),
    source_id    text NOT NULL,
    sku          text,
    quantity     int,
    amount_minor bigint NOT NULL CHECK (amount_minor >= 0),
    status       text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PAID')),
    created_at   timestamptz NOT NULL DEFAULT now(),
    UNIQUE (order_id, source_id),
    CHECK ((reason = 'RETURN') = (sku IS NOT NULL AND quantity IS NOT NULL))
);

CREATE FUNCTION reject_history_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION '% on % is not allowed: history is append-only', TG_OP, TG_TABLE_NAME
        USING ERRCODE = '42501';
END $$;
CREATE TRIGGER stock_movement_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON stock_movement
    FOR EACH STATEMENT EXECUTE FUNCTION reject_history_change();
CREATE TRIGGER price_history_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON price_history
    FOR EACH STATEMENT EXECUTE FUNCTION reject_history_change();
