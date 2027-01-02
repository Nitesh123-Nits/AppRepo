package com.example.ledger;

/** A rejected ledger operation. Nothing was booked. */
public class LedgerException extends RuntimeException {

    public enum Reason {
        ACCOUNT_NOT_FOUND, ACCOUNT_NOT_OPERABLE, CURRENCY_MISMATCH, INSUFFICIENT_FUNDS,
        IDEMPOTENCY_KEY_REUSED, JOURNAL_NOT_FOUND, NOT_REVERSIBLE, HOLD_NOT_FOUND, HOLD_NOT_ACTIVE
    }

    private final Reason reason;

    public LedgerException(Reason reason, String message) {
        super(message);
        this.reason = reason;
    }

    public Reason reason() {
        return reason;
    }
}
