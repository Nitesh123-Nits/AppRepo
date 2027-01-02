CREATE TABLE account (
    id            text PRIMARY KEY,
    currency      char(3) NOT NULL,
    balance_minor bigint  NOT NULL DEFAULT 0,      -- cached; always the sum of its postings
    may_overdraw  boolean NOT NULL DEFAULT false,  -- platform accounts only
    CONSTRAINT account_not_overdrawn CHECK (may_overdraw OR balance_minor >= 0),
    UNIQUE (id, currency)
);
CREATE TABLE journal (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    idempotency_key text        NOT NULL UNIQUE,
    reverses        bigint      UNIQUE REFERENCES journal,
    reason          text        NOT NULL,
    booked_at       timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE posting (
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    journal_id   bigint  NOT NULL REFERENCES journal,
    account_id   text    NOT NULL,
    currency     char(3) NOT NULL,
    amount_minor bigint  NOT NULL CHECK (amount_minor <> 0),
    FOREIGN KEY (account_id, currency) REFERENCES account (id, currency)
);
CREATE INDEX posting_account_idx ON posting (account_id, id);
CREATE INDEX posting_journal_idx ON posting (journal_id);

CREATE FUNCTION posting_updates_balance() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    UPDATE account SET balance_minor = balance_minor + NEW.amount_minor WHERE id = NEW.account_id;
    RETURN NEW;
END $$;
CREATE TRIGGER posting_updates_balance AFTER INSERT ON posting FOR EACH ROW EXECUTE FUNCTION posting_updates_balance();

-- Checked at commit, when all postings of the journal exist.
CREATE FUNCTION journal_must_balance() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF EXISTS (SELECT 1 FROM posting WHERE journal_id = NEW.journal_id GROUP BY currency HAVING sum(amount_minor) <> 0) THEN
        RAISE EXCEPTION 'journal % does not balance', NEW.journal_id;
    END IF;
    RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER journal_must_balance AFTER INSERT ON posting
    DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION journal_must_balance();

CREATE FUNCTION posting_is_final() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'postings are final; write a reversing journal';
END $$;
CREATE TRIGGER posting_is_final BEFORE UPDATE OR DELETE ON posting FOR EACH ROW EXECUTE FUNCTION posting_is_final();
