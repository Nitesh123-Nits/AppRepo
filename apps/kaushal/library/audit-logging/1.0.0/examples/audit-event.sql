CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE audit_event (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    actor_id    text        NOT NULL,
    actor_type  text        NOT NULL CHECK (actor_type IN ('USER', 'STAFF', 'SYSTEM')),
    behalf_of   text,
    action      text        NOT NULL,
    object_type text        NOT NULL,
    object_id   text        NOT NULL,
    outcome     text        NOT NULL CHECK (outcome IN ('DONE', 'REFUSED')),
    reason      text,
    changes     jsonb       NOT NULL DEFAULT '{}',
    request_id  text,
    prev_hash   bytea,
    row_hash    bytea       NOT NULL
);
CREATE INDEX audit_event_object_idx ON audit_event (object_type, object_id, occurred_at);
CREATE INDEX audit_event_actor_idx  ON audit_event (actor_id, occurred_at);

CREATE FUNCTION audit_event_chain() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    -- One writer at a time keeps the chain in order. For high volume, keep one chain per tenant.
    PERFORM pg_advisory_xact_lock(hashtext('audit_event'));
    SELECT row_hash INTO NEW.prev_hash FROM audit_event ORDER BY id DESC LIMIT 1;
    NEW.row_hash := digest(
        coalesce(encode(NEW.prev_hash, 'hex'), '') ||
        jsonb_build_array(extract(epoch FROM NEW.occurred_at), NEW.actor_id, NEW.actor_type, NEW.behalf_of, NEW.action,
                          NEW.object_type, NEW.object_id, NEW.outcome, NEW.reason, NEW.changes, NEW.request_id)::text, 'sha256');
    RETURN NEW;
END $$;
CREATE TRIGGER audit_event_chain BEFORE INSERT ON audit_event FOR EACH ROW EXECUTE FUNCTION audit_event_chain();

CREATE FUNCTION audit_event_is_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'audit_event is append-only';
END $$;
CREATE TRIGGER audit_event_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON audit_event
    FOR EACH STATEMENT EXECUTE FUNCTION audit_event_is_append_only();
