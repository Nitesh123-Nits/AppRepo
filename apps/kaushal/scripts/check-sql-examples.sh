#!/usr/bin/env bash
# Runs the SQL examples on a real PostgreSQL (PGHOST, PGUSER, PGPASSWORD), and tries to break the rules they promise.
set -euo pipefail
cd "$(dirname "$0")/.."
run() { psql -d "$1" -v ON_ERROR_STOP=1 -qAt "${@:2}"; }
fresh() { psql -d postgres -qc "DROP DATABASE IF EXISTS $1" -c "CREATE DATABASE $1"; }
refused() { if out=$(run "$1" -c "$2" 2>&1); then echo "should have been refused: $2"; exit 1; elif ! grep -q "$3" <<<"$out"; then echo "wrong error: $out"; exit 1; fi; }
example() { ls library/*/*/examples/"$1".sql; }

fresh ex_booking; run ex_booking -f "$(example booking)" >/dev/null
run ex_booking -c "INSERT INTO booking (room_id, customer_id, during, price_minor) VALUES (1, 1, '[2027-01-01,2027-01-03)', 5)"
refused ex_booking "INSERT INTO booking (room_id, customer_id, during, price_minor) VALUES (1, 2, '[2027-01-02,2027-01-04)', 5)" booking_no_overlap

fresh ex_ledger; run ex_ledger -f "$(example ledger)"
run ex_ledger -c "INSERT INTO account (id, currency, may_overdraw) VALUES ('platform', 'INR', true), ('c1', 'INR', false)"
move() { echo "BEGIN; INSERT INTO journal (idempotency_key, reason) VALUES ('$1', 't'); INSERT INTO posting (journal_id, account_id, currency, amount_minor) SELECT max(id), 'platform', 'INR', $2 FROM journal; INSERT INTO posting (journal_id, account_id, currency, amount_minor) SELECT max(id), 'c1', 'INR', $3 FROM journal; COMMIT;"; }
run ex_ledger -c "$(move a -500 500)"
refused ex_ledger "$(move b 1 100)" "does not balance"
refused ex_ledger "$(move c 600 -600)" account_not_overdrawn
refused ex_ledger "$(move a -1 1)" journal_idempotency_key_key
refused ex_ledger "DELETE FROM posting" "postings are final"
[ "$(run ex_ledger -c "SELECT balance_minor FROM account WHERE id = 'c1'")" = 500 ]

fresh ex_audit; run ex_audit -f "$(example audit-event)"
run ex_audit -c "INSERT INTO audit_event (actor_id, actor_type, action, object_type, object_id, outcome) VALUES ('u', 'STAFF', 'a', 'o', '1', 'DONE'), ('u', 'STAFF', 'b', 'o', '1', 'DONE')"
[ "$(run ex_audit -c "SELECT count(*) FROM audit_event a JOIN audit_event b ON b.prev_hash = a.row_hash")" = 1 ]
refused ex_audit "DELETE FROM audit_event" append-only
refused ex_audit "UPDATE audit_event SET reason = 'x'" append-only

fresh ex_tenant; run ex_tenant -f "$(example tenant-isolation)" >/dev/null
run ex_tenant -c "DROP ROLE IF EXISTS ex_app" -c "CREATE ROLE ex_app" -c "GRANT SELECT, INSERT ON project TO ex_app"
[ "$(run ex_tenant -c "SET ROLE ex_app" -c "SELECT count(*) FROM project")" = 0 ]
[ "$(run ex_tenant -c "SET ROLE ex_app" -c "SET app.tenant_id = '6f1c0c1e-7f0b-4d6a-9a55-2b8f5c1d0a01'" -c "SELECT count(*) FROM project")" = 1 ]
refused ex_tenant "SET ROLE ex_app; SET app.tenant_id = '6f1c0c1e-7f0b-4d6a-9a55-2b8f5c1d0a01'; INSERT INTO project (tenant_id, name) VALUES (gen_random_uuid(), 'x')" "row-level security"
run ex_tenant -c "DROP OWNED BY ex_app" -c "DROP ROLE ex_app"

fresh ex_outbox; run ex_outbox -f "$(example outbox)" >/dev/null
fresh ex_expand; run ex_expand -c "CREATE TABLE customer (id bigint PRIMARY KEY, phone text); INSERT INTO customer VALUES (1, '9876543210'), (2, 'unknown')"
run ex_expand -f "$(example expand-and-backfill)" >/dev/null
[ "$(run ex_expand -c "SELECT phone_e164 FROM customer WHERE id = 1")" = "+919876543210" ]
for db in booking ledger audit tenant outbox expand; do psql -d postgres -qc "DROP DATABASE ex_$db"; done
echo "SQL examples do what they promise"
