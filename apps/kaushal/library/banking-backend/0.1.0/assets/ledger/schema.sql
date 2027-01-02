-- Double-entry ledger template for PostgreSQL 13+.
-- Amounts are BIGINT minor units (paise, cents). Balances are stored on the
-- account's normal side, so a healthy balance is positive for every account.

CREATE TABLE business_day (
    singleton     boolean PRIMARY KEY DEFAULT true CHECK (singleton),
    business_date date NOT NULL
);

CREATE TABLE ledger_account (
    id                    uuid PRIMARY KEY,
    code                  text NOT NULL UNIQUE,
    currency              char(3) NOT NULL,
    normal_side           text NOT NULL CHECK (normal_side IN ('DEBIT', 'CREDIT')),
    status                text NOT NULL DEFAULT 'ACTIVE'
                          CHECK (status IN ('ACTIVE', 'DEBIT_FROZEN', 'FROZEN', 'CLOSED')),
    balance_minor         bigint NOT NULL DEFAULT 0,
    held_minor            bigint NOT NULL DEFAULT 0 CHECK (held_minor >= 0),
    overdraft_limit_minor bigint NOT NULL DEFAULT 0 CHECK (overdraft_limit_minor >= 0),
    -- false for internal accounts (settlement, suspense) that may go either way
    enforce_floor         boolean NOT NULL DEFAULT true,
    UNIQUE (id, currency),
    -- Backstop: application code checks this first to give a proper error.
    CONSTRAINT available_not_below_floor CHECK
        (NOT enforce_floor OR balance_minor - held_minor >= -overdraft_limit_minor)
);

CREATE TABLE journal (
    id              uuid PRIMARY KEY,
    client_id       text NOT NULL,
    idempotency_key text NOT NULL,
    request_hash    text NOT NULL,
    type            text NOT NULL,
    business_date   date NOT NULL,
    value_date      date NOT NULL,
    narrative       text NOT NULL,
    reversal_of     uuid UNIQUE REFERENCES journal (id),
    booked_at       timestamptz NOT NULL DEFAULT now(),
    created_xid     xid8 NOT NULL DEFAULT pg_current_xact_id(),
    UNIQUE (client_id, idempotency_key)
);
CREATE INDEX journal_business_date_idx ON journal (business_date);

CREATE TABLE posting (
    id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    journal_id          uuid NOT NULL REFERENCES journal (id),
    account_id          uuid NOT NULL,
    currency            char(3) NOT NULL,
    side                text NOT NULL CHECK (side IN ('DEBIT', 'CREDIT')),
    amount_minor        bigint NOT NULL CHECK (amount_minor > 0),
    balance_after_minor bigint NOT NULL,
    -- A posting can never be in a different currency from its account.
    FOREIGN KEY (account_id, currency) REFERENCES ledger_account (id, currency)
);
CREATE INDEX posting_account_idx ON posting (account_id, id);
CREATE INDEX posting_journal_idx ON posting (journal_id);

CREATE TABLE account_hold (
    id           uuid PRIMARY KEY,
    account_id   uuid NOT NULL REFERENCES ledger_account (id),
    reference    text NOT NULL UNIQUE,
    amount_minor bigint NOT NULL CHECK (amount_minor > 0),
    status       text NOT NULL DEFAULT 'ACTIVE'
                 CHECK (status IN ('ACTIVE', 'CAPTURED', 'RELEASED', 'EXPIRED')),
    expires_at   timestamptz NOT NULL,
    journal_id   uuid REFERENCES journal (id),
    CHECK ((status = 'CAPTURED') = (journal_id IS NOT NULL))
);
CREATE INDEX account_hold_active_idx ON account_hold (account_id) WHERE status = 'ACTIVE';
CREATE INDEX account_hold_expiry_idx ON account_hold (expires_at) WHERE status = 'ACTIVE';

-- 1. Every journal balances per currency, checked at COMMIT.
CREATE FUNCTION assert_journal_balanced() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    target uuid := CASE WHEN TG_TABLE_NAME = 'journal' THEN (to_jsonb(NEW) ->> 'id')::uuid
                        ELSE (to_jsonb(NEW) ->> 'journal_id')::uuid END;
BEGIN
    IF (SELECT count(*) FROM posting WHERE journal_id = target) < 2 THEN
        RAISE EXCEPTION 'journal % needs at least two postings', target USING ERRCODE = '23514';
    END IF;
    IF EXISTS (SELECT 1 FROM posting WHERE journal_id = target GROUP BY currency
               HAVING sum(CASE side WHEN 'DEBIT' THEN amount_minor ELSE -amount_minor END) <> 0) THEN
        RAISE EXCEPTION 'journal % is not balanced', target USING ERRCODE = '23514';
    END IF;
    RETURN NULL;
END $$;

CREATE CONSTRAINT TRIGGER journal_balanced AFTER INSERT ON journal
    DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION assert_journal_balanced();
CREATE CONSTRAINT TRIGGER posting_balanced AFTER INSERT ON posting
    DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION assert_journal_balanced();

-- 2. Booked history is append-only. Corrections are new, reversing journals.
CREATE FUNCTION reject_ledger_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION '% on % is not allowed: post a reversal', TG_OP, TG_TABLE_NAME
        USING ERRCODE = '42501';
END $$;

CREATE TRIGGER journal_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON journal
    FOR EACH STATEMENT EXECUTE FUNCTION reject_ledger_mutation();
CREATE TRIGGER posting_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON posting
    FOR EACH STATEMENT EXECUTE FUNCTION reject_ledger_mutation();

-- 3. Nobody adds postings to a journal after the transaction that created it.
CREATE FUNCTION assert_journal_open() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM journal
                   WHERE id = NEW.journal_id AND created_xid = pg_current_xact_id()) THEN
        RAISE EXCEPTION 'journal % is already booked', NEW.journal_id USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER posting_journal_open BEFORE INSERT ON posting
    FOR EACH ROW EXECUTE FUNCTION assert_journal_open();
