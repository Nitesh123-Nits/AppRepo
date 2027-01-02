package com.example.ledger;

import com.example.ledger.LedgerException.Reason;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDate;
import java.util.Collection;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.TreeSet;
import java.util.UUID;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;

/**
 * The only component that writes balances and postings.
 *
 * <p>Requires READ COMMITTED (the PostgreSQL default): after waiting for a concurrent duplicate,
 * the replay lookup must be able to see what that other transaction committed.
 */
public class PostingService {

    private final JdbcClient jdbc;

    public PostingService(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional
    public PostedJournal post(PostJournalCommand command) {
        return book(command, null);
    }

    /** Books the mirror image of a journal. A journal can be reversed once; a reversal cannot be reversed. */
    @Transactional
    public PostedJournal reverse(UUID originalId, String clientId, String idempotencyKey, String reason) {
        record Original(UUID reversalOf) { }
        Original original = jdbc.sql("SELECT reversal_of FROM journal WHERE id = :id")
                .param("id", originalId)
                .query((rs, n) -> new Original(rs.getObject("reversal_of", UUID.class)))
                .optional()
                .orElseThrow(() -> new LedgerException(Reason.JOURNAL_NOT_FOUND, "no journal " + originalId));
        if (original.reversalOf() != null) {
            throw new LedgerException(Reason.NOT_REVERSIBLE, originalId + " is itself a reversal");
        }
        List<PostingLine> mirrored = jdbc.sql("""
                        SELECT account_id, side, amount_minor, currency
                        FROM posting WHERE journal_id = :id ORDER BY id""")
                .param("id", originalId)
                .query((rs, n) -> new PostingLine(rs.getObject("account_id", UUID.class),
                        Side.valueOf(rs.getString("side")).opposite(),
                        rs.getLong("amount_minor"), rs.getString("currency")))
                .list();
        try {
            return book(new PostJournalCommand(clientId, idempotencyKey, "REVERSAL", null, reason, mirrored),
                    originalId);
        } catch (DuplicateKeyException e) {
            throw new LedgerException(Reason.NOT_REVERSIBLE, originalId + " is already reversed");
        }
    }

    private PostedJournal book(PostJournalCommand command, UUID reversalOf) {
        // FOR SHARE makes the end-of-day date roll wait for postings already in flight.
        LocalDate businessDate = jdbc.sql("SELECT business_date FROM business_day FOR SHARE")
                .query(LocalDate.class).single();
        String hash = hash(command, reversalOf);
        UUID journalId = UUID.randomUUID();

        // A concurrent duplicate blocks here until the first transaction commits or rolls back.
        int inserted = jdbc.sql("""
                        INSERT INTO journal (id, client_id, idempotency_key, request_hash, type,
                                             business_date, value_date, narrative, reversal_of)
                        VALUES (:id, :client, :key, :hash, :type, :businessDate, :valueDate, :narrative, :reversalOf)
                        ON CONFLICT (client_id, idempotency_key) DO NOTHING""")
                .param("id", journalId)
                .param("client", command.clientId())
                .param("key", command.idempotencyKey())
                .param("hash", hash)
                .param("type", command.type())
                .param("businessDate", businessDate)
                .param("valueDate", Objects.requireNonNullElse(command.valueDate(), businessDate))
                .param("narrative", command.narrative())
                .param("reversalOf", reversalOf, java.sql.Types.OTHER)
                .update();
        if (inserted == 0) {
            return replay(command, hash);
        }

        Map<UUID, LockedAccount> accounts = lockAccounts(
                command.lines().stream().map(PostingLine::accountId).toList());
        Map<UUID, Long> balances = new LinkedHashMap<>();
        for (PostingLine line : command.lines()) {
            LockedAccount account = accounts.get(line.accountId());
            account.requireOperable(line);
            long current = balances.getOrDefault(account.id(), account.balanceMinor());
            long signed = line.side() == account.normalSide() ? line.amountMinor() : -line.amountMinor();
            long after = Math.addExact(current, signed);
            balances.put(account.id(), after);
            jdbc.sql("""
                            INSERT INTO posting (journal_id, account_id, currency, side, amount_minor, balance_after_minor)
                            VALUES (:journal, :account, :currency, :side, :amount, :after)""")
                    .param("journal", journalId)
                    .param("account", account.id())
                    .param("currency", line.currency())
                    .param("side", line.side().name())
                    .param("amount", line.amountMinor())
                    .param("after", after)
                    .update();
        }
        balances.forEach((id, balance) -> {
            LockedAccount account = accounts.get(id);
            // Only a journal that takes money out of an account can fail for lack of funds.
            if (balance < account.balanceMinor()) {
                account.requireAvailable(balance, account.heldMinor());
            }
            jdbc.sql("UPDATE ledger_account SET balance_minor = :balance WHERE id = :id")
                    .param("balance", balance).param("id", id).update();
        });
        return new PostedJournal(journalId, businessDate, false);
    }

    private PostedJournal replay(PostJournalCommand command, String hash) {
        record Existing(UUID id, LocalDate businessDate, String hash) { }
        Existing existing = jdbc.sql("""
                        SELECT id, business_date, request_hash FROM journal
                        WHERE client_id = :client AND idempotency_key = :key""")
                .param("client", command.clientId())
                .param("key", command.idempotencyKey())
                .query((rs, n) -> new Existing(rs.getObject("id", UUID.class),
                        rs.getObject("business_date", LocalDate.class), rs.getString("request_hash")))
                .single();
        if (!existing.hash().equals(hash)) {
            throw new LedgerException(Reason.IDEMPOTENCY_KEY_REUSED,
                    "idempotency key was already used for a different request");
        }
        return new PostedJournal(existing.id(), existing.businessDate(), true);
    }

    /** Locks accounts in id order. Every code path must lock this way, or two transfers can deadlock. */
    Map<UUID, LockedAccount> lockAccounts(Collection<UUID> ids) {
        Map<UUID, LockedAccount> locked = new LinkedHashMap<>();
        for (UUID id : new TreeSet<>(ids)) {
            Optional<LockedAccount> account = jdbc.sql("""
                            SELECT id, currency, normal_side, status, balance_minor, held_minor,
                                   overdraft_limit_minor, enforce_floor
                            FROM ledger_account WHERE id = :id FOR UPDATE""")
                    .param("id", id)
                    .query((rs, n) -> new LockedAccount(rs.getObject("id", UUID.class), rs.getString("currency"),
                            Side.valueOf(rs.getString("normal_side")), rs.getString("status"),
                            rs.getLong("balance_minor"), rs.getLong("held_minor"),
                            rs.getLong("overdraft_limit_minor"), rs.getBoolean("enforce_floor")))
                    .optional();
            locked.put(id, account.orElseThrow(
                    () -> new LedgerException(Reason.ACCOUNT_NOT_FOUND, "no account " + id)));
        }
        return locked;
    }

    record LockedAccount(UUID id, String currency, Side normalSide, String status, long balanceMinor,
                         long heldMinor, long overdraftLimitMinor, boolean enforceFloor) {

        void requireOperable(PostingLine line) {
            boolean allowed = switch (status) {
                case "ACTIVE" -> true;
                case "DEBIT_FROZEN" -> line.side() == Side.CREDIT;
                default -> false;
            };
            if (!allowed) {
                throw new LedgerException(Reason.ACCOUNT_NOT_OPERABLE, id + " is " + status);
            }
            if (!currency.equals(line.currency())) {
                throw new LedgerException(Reason.CURRENCY_MISMATCH, id + " is held in " + currency);
            }
        }

        void requireAvailable(long newBalance, long newHeld) {
            if (enforceFloor && Math.subtractExact(newBalance, newHeld) < -overdraftLimitMinor) {
                throw new LedgerException(Reason.INSUFFICIENT_FUNDS, "insufficient available balance in " + id);
            }
        }
    }

    private static String hash(PostJournalCommand command, UUID reversalOf) {
        StringBuilder canonical = new StringBuilder();
        append(canonical, command.type());
        append(canonical, String.valueOf(command.valueDate()));
        append(canonical, command.narrative());
        append(canonical, String.valueOf(reversalOf));
        for (PostingLine line : command.lines()) {
            append(canonical, line.accountId().toString());
            append(canonical, line.side().name());
            append(canonical, Long.toString(line.amountMinor()));
            append(canonical, line.currency());
        }
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(canonical.toString().getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 is required on every Java platform", e);
        }
    }

    /** Length-prefixed, so two different requests can never produce the same canonical text. */
    private static void append(StringBuilder target, String value) {
        target.append(value.length()).append(':').append(value);
    }
}
