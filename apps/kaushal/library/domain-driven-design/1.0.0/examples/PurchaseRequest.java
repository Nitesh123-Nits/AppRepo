package com.example.ddd;

import java.util.ArrayList;
import java.util.List;

/**
 * Invariants, true after every method:
 * the total never exceeds the budget; an approved request never changes; nobody approves their own request.
 */
public final class PurchaseRequest {
    public record Item(String description, long priceMinor) {
        public Item {
            if (priceMinor <= 0) throw new IllegalArgumentException("price must be positive");
        }
    }
    public record PurchaseApproved(String requestId, String approverId, long totalMinor) {}

    private final String id;
    private final String requesterId;
    private final long budgetMinor;
    private final List<Item> items = new ArrayList<>();
    private boolean approved;

    public PurchaseRequest(String id, String requesterId, long budgetMinor) {
        this.id = id;
        this.requesterId = requesterId;
        this.budgetMinor = budgetMinor;
    }

    public void add(Item item) {
        if (approved) throw new IllegalStateException("Approved requests cannot change");
        if (Math.addExact(totalMinor(), item.priceMinor()) > budgetMinor) throw new IllegalStateException("Over budget");
        items.add(item);
    }

    /** Returns the event to publish once the change is committed. */
    public PurchaseApproved approveBy(String approverId) {
        if (approved) throw new IllegalStateException("Already approved");
        if (items.isEmpty()) throw new IllegalStateException("Nothing to approve");
        if (approverId.equals(requesterId)) throw new IllegalStateException("Requesters cannot approve their own request");
        approved = true;
        return new PurchaseApproved(id, approverId, totalMinor());
    }

    public long totalMinor() { return items.stream().mapToLong(Item::priceMinor).sum(); }
}
