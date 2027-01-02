package com.example.ledger;

import com.example.ledger.LedgerException.Reason;
import com.example.ledger.PostingService.LockedAccount;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;

/** Reserves funds (card authorisation, lien, outgoing payment). A hold is not a posting. */
public class HoldService {

    private final JdbcClient jdbc;
    private final PostingService postings;

    public HoldService(JdbcClient jdbc, PostingService postings) {
        this.jdbc = jdbc;
        this.postings = postings;
    }

    /** @param reference unique per reservation, so a retry returns the same hold */
    @Transactional
    public UUID place(UUID accountId, long amountMinor, String reference, Instant expiresAt) {
        if (amountMinor <= 0) {
            throw new IllegalArgumentException("amountMinor must be positive");
        }
        LockedAccount account = postings.lockAccounts(List.of(accountId)).get(accountId);
        UUID holdId = UUID.randomUUID();
        int inserted = jdbc.sql("""
                        INSERT INTO account_hold (id, account_id, reference, amount_minor, expires_at)
                        VALUES (:id, :account, :reference, :amount, :expiresAt)
                        ON CONFLICT (reference) DO NOTHING""")
                .param("id", holdId).param("account", accountId).param("reference", reference)
                .param("amount", amountMinor).param("expiresAt", OffsetDateTime.ofInstant(expiresAt, ZoneOffset.UTC))
                .update();
        if (inserted == 0) {
            return jdbc.sql("""
                            SELECT id FROM account_hold
                            WHERE reference = :reference AND account_id = :account AND amount_minor = :amount""")
                    .param("reference", reference).param("account", accountId).param("amount", amountMinor)
                    .query(UUID.class).optional()
                    .orElseThrow(() -> new LedgerException(Reason.IDEMPOTENCY_KEY_REUSED,
                            "hold reference was already used for a different request"));
        }
        if (!account.status().equals("ACTIVE")) {
            throw new LedgerException(Reason.ACCOUNT_NOT_OPERABLE, accountId + " is " + account.status());
        }
        long held = Math.addExact(account.heldMinor(), amountMinor);
        account.requireAvailable(account.balanceMinor(), held);
        setHeld(accountId, held);
        return holdId;
    }

    /** Books up to the held amount to another account and frees the rest, in one transaction. */
    @Transactional
    public PostedJournal capture(UUID holdId, long amountMinor, UUID creditAccountId, String clientId) {
        UUID debitAccountId = find(holdId, false).accountId();
        // Lock both accounts up front, in id order. Locking only the held one here and the other
        // inside post() would take them out of order and allow a deadlock.
        LockedAccount debit = postings.lockAccounts(List.of(debitAccountId, creditAccountId)).get(debitAccountId);
        Hold hold = find(holdId, true);
        PostJournalCommand command = new PostJournalCommand(clientId, "hold-capture:" + holdId, "HOLD_CAPTURE", null,
                "Capture of hold " + holdId, List.of(
                new PostingLine(debitAccountId, Side.DEBIT, amountMinor, debit.currency()),
                new PostingLine(creditAccountId, Side.CREDIT, amountMinor, debit.currency())));
        if (hold.status().equals("CAPTURED")) {
            return postings.post(command); // replays, or rejects a different amount
        }
        if (!hold.status().equals("ACTIVE")) {
            throw new LedgerException(Reason.HOLD_NOT_ACTIVE, holdId + " is " + hold.status());
        }
        if (amountMinor > hold.amountMinor()) {
            throw new IllegalArgumentException("cannot capture more than the held amount");
        }
        setHeld(debitAccountId, debit.heldMinor() - hold.amountMinor());
        PostedJournal journal = postings.post(command);
        jdbc.sql("UPDATE account_hold SET status = 'CAPTURED', journal_id = :journal WHERE id = :id")
                .param("journal", journal.journalId()).param("id", holdId).update();
        return journal;
    }

    /** Frees a hold. Calling it again is harmless; releasing a captured hold is an error. */
    @Transactional
    public void release(UUID holdId) {
        UUID accountId = find(holdId, false).accountId();
        LockedAccount account = postings.lockAccounts(List.of(accountId)).get(accountId);
        Hold hold = find(holdId, true);
        switch (hold.status()) {
            case "RELEASED", "EXPIRED" -> { }
            case "ACTIVE" -> {
                setHeld(accountId, account.heldMinor() - hold.amountMinor());
                jdbc.sql("UPDATE account_hold SET status = 'RELEASED' WHERE id = :id").param("id", holdId).update();
            }
            default -> throw new LedgerException(Reason.HOLD_NOT_ACTIVE, holdId + " is " + hold.status());
        }
    }

    private void setHeld(UUID accountId, long heldMinor) {
        jdbc.sql("UPDATE ledger_account SET held_minor = :held WHERE id = :id")
                .param("held", heldMinor).param("id", accountId).update();
    }

    private Hold find(UUID holdId, boolean lock) {
        return jdbc.sql("SELECT account_id, amount_minor, status FROM account_hold WHERE id = :id"
                        + (lock ? " FOR UPDATE" : ""))
                .param("id", holdId)
                .query((rs, n) -> new Hold(rs.getObject("account_id", UUID.class),
                        rs.getLong("amount_minor"), rs.getString("status")))
                .optional()
                .orElseThrow(() -> new LedgerException(Reason.HOLD_NOT_FOUND, "no hold " + holdId));
    }

    private record Hold(UUID accountId, long amountMinor, String status) { }
}
