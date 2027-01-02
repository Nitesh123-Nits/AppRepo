package com.example.ledger;

import java.time.LocalDate;
import java.util.UUID;

/** @param replayed true when the key had already been booked and nothing new was posted */
public record PostedJournal(UUID journalId, LocalDate businessDate, boolean replayed) {
}
