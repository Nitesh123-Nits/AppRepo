package com.example.ledger;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * A balanced set of postings to book atomically.
 *
 * @param clientId       authenticated caller; idempotency keys are scoped to it
 * @param idempotencyKey generated once per business intent, reused on every retry
 * @param valueDate      date the money counts for interest; null means the business date
 */
public record PostJournalCommand(String clientId, String idempotencyKey, String type,
                                 LocalDate valueDate, String narrative, List<PostingLine> lines) {

    public PostJournalCommand {
        Objects.requireNonNull(clientId, "clientId");
        Objects.requireNonNull(idempotencyKey, "idempotencyKey");
        Objects.requireNonNull(type, "type");
        Objects.requireNonNull(narrative, "narrative");
        lines = List.copyOf(lines);
        if (lines.size() < 2) {
            throw new IllegalArgumentException("a journal needs at least two lines");
        }
        Map<String, Long> netByCurrency = new HashMap<>();
        for (PostingLine line : lines) {
            long signed = line.side() == Side.DEBIT ? line.amountMinor() : -line.amountMinor();
            netByCurrency.merge(line.currency(), signed, Math::addExact);
        }
        if (netByCurrency.values().stream().anyMatch(net -> net != 0)) {
            throw new IllegalArgumentException("journal is not balanced: " + netByCurrency);
        }
    }
}
