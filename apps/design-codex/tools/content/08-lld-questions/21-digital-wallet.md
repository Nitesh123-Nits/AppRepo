---
id: digital-wallet
title: Design a Digital Wallet (Paytm / PhonePe wallet LLD)
level: Medium
companies: Paytm, PhonePe, Razorpay, Amazon Pay, Google Pay, Cred, Juspay
summary: Accounts, top-up, peer-to-peer transfers with deadlock-free locking, idempotent transactions, a transaction ledger and statements.
---
## 1. Requirements

- Users have wallets with a balance (paise). Top up from a bank/card (external, simulated), pay merchants, transfer to other users.
- Transfers must be **atomic** (debit and credit both or neither), **never overdraw**, and **idempotent** (retries with the same request id don't double-transfer).
- Transaction history/statement per user, ordered by time; filters by type.
- Limits: max balance, per-transaction limit (KYC-dependent) — extension.
- Concurrent transfers in both directions must not deadlock.

## 2. Model

```mermaid
classDiagram
  class Wallet { id userId -long balance -ReentrantLock lock +debit(amt) +credit(amt) }
  class Transaction { <<record>> id requestId type from to amount status at }
  class WalletService {
    +topUp(userId, amount, requestId) Transaction
    +transfer(from, to, amount, requestId) Transaction
    +statement(userId) List~Transaction~
  }
  class PaymentSource { <<interface>> +charge(userId, amount, requestId) boolean }
  WalletService o-- Wallet
  WalletService o-- Transaction
  WalletService --> PaymentSource
```

## 3. Code

```java
public enum TxnType { TOP_UP, TRANSFER, PAYMENT }
public enum TxnStatus { SUCCESS, FAILED }
public record Transaction(String id, String requestId, TxnType type, String from, String to, long amount, TxnStatus status, String reason, Instant at) {}

public class InsufficientBalanceException extends RuntimeException { public InsufficientBalanceException(String m) { super(m); } }

public final class Wallet {
    private final String id; private long balance; final ReentrantLock lock = new ReentrantLock();
    public Wallet(String id) { this.id = id; }
    void debit(long amt) { if (balance < amt) throw new InsufficientBalanceException("Wallet " + id + " has " + balance + ", needs " + amt); balance -= amt; }
    void credit(long amt) { balance += amt; }
    public String id() { return id; }
    public long balance() { lock.lock(); try { return balance; } finally { lock.unlock(); } }
}

public interface PaymentSource { boolean charge(String userId, long amount, String requestId); }

public final class WalletService {
    private static final long MAX_BALANCE = 2_00_000_00L;              // ₹2 lakh
    private final Map<String, Wallet> wallets = new ConcurrentHashMap<>();
    private final Map<String, Transaction> byRequestId = new ConcurrentHashMap<>();   // idempotency
    private final Map<String, List<Transaction>> history = new ConcurrentHashMap<>();
    private final PaymentSource source; private final AtomicLong seq = new AtomicLong();
    public WalletService(PaymentSource source) { this.source = source; }

    public Wallet open(String userId) {
        if (wallets.putIfAbsent(userId, new Wallet(userId)) != null) throw new IllegalStateException("Wallet exists");
        return wallets.get(userId);
    }

    public Transaction topUp(String userId, long amount, String requestId) {
        return idempotent(requestId, () -> {
            Wallet w = wallet(userId); validate(amount);
            if (!source.charge(userId, amount, requestId)) return record(requestId, TxnType.TOP_UP, null, userId, amount, TxnStatus.FAILED, "charge declined");
            w.lock.lock();
            try {
                if (w.balance() + amount > MAX_BALANCE) return record(requestId, TxnType.TOP_UP, null, userId, amount, TxnStatus.FAILED, "balance limit");
                w.credit(amount);
            } finally { w.lock.unlock(); }
            return record(requestId, TxnType.TOP_UP, null, userId, amount, TxnStatus.SUCCESS, null);
        });
    }

    /** Locks both wallets in a global order (by id) → no deadlock when A→B and B→A run concurrently. */
    public Transaction transfer(String fromId, String toId, long amount, String requestId) {
        if (fromId.equals(toId)) throw new IllegalArgumentException("Cannot transfer to self");
        return idempotent(requestId, () -> {
            validate(amount);
            Wallet from = wallet(fromId), to = wallet(toId);
            Wallet first = from.id().compareTo(to.id()) < 0 ? from : to, second = first == from ? to : from;
            first.lock.lock(); second.lock.lock();
            try {
                from.debit(amount);                                     // throws before any credit → atomic
                to.credit(amount);
            } catch (InsufficientBalanceException e) {
                return record(requestId, TxnType.TRANSFER, fromId, toId, amount, TxnStatus.FAILED, e.getMessage());
            } finally { second.lock.unlock(); first.lock.unlock(); }
            return record(requestId, TxnType.TRANSFER, fromId, toId, amount, TxnStatus.SUCCESS, null);
        });
    }

    public long balanceOf(String userId) { return wallet(userId).balance(); }

    public List<Transaction> statement(String userId) {
        return history.getOrDefault(userId, List.of()).stream().sorted(Comparator.comparing(Transaction::at).reversed()).toList();
    }

    private Transaction idempotent(String requestId, Supplier<Transaction> op) {
        // computeIfAbsent runs the operation at most once per requestId, even under concurrent retries
        return byRequestId.computeIfAbsent(requestId, k -> op.get());
    }
    private Transaction record(String reqId, TxnType type, String from, String to, long amt, TxnStatus st, String reason) {
        Transaction t = new Transaction("T" + seq.incrementAndGet(), reqId, type, from, to, amt, st, reason, Instant.now());
        if (from != null) history.computeIfAbsent(from, k -> new CopyOnWriteArrayList<>()).add(t);
        if (to != null) history.computeIfAbsent(to, k -> new CopyOnWriteArrayList<>()).add(t);
        return t;
    }
    private void validate(long amount) { if (amount <= 0) throw new IllegalArgumentException("Amount must be positive"); }
    private Wallet wallet(String id) { return Optional.ofNullable(wallets.get(id)).orElseThrow(() -> new IllegalArgumentException("No wallet " + id)); }
}

public class Main {
    public static void main(String[] args) throws Exception {
        WalletService svc = new WalletService((user, amt, req) -> true);  // bank always approves in the demo
        svc.open("alice"); svc.open("bob");
        svc.topUp("alice", 10_000_00, "req-1");
        svc.topUp("alice", 10_000_00, "req-1");                           // retry: no double credit
        svc.topUp("bob", 5_000_00, "req-2");

        // 2,000 concurrent transfers in both directions: no deadlock, money conserved
        ExecutorService pool = Executors.newFixedThreadPool(8);
        List<Callable<Transaction>> jobs = new ArrayList<>();
        for (int i = 0; i < 1000; i++) {
            int n = i;
            jobs.add(() -> svc.transfer("alice", "bob", 100, "a2b-" + n));
            jobs.add(() -> svc.transfer("bob", "alice", 100, "b2a-" + n));
        }
        pool.invokeAll(jobs); pool.shutdown();
        long a = svc.balanceOf("alice"), b = svc.balanceOf("bob");
        System.out.printf("alice=%d bob=%d sum=%d (expected 1500000), alice txns=%d%n", a, b, a + b, svc.statement("alice").size());
    }
}
```

## 4. Discussion

- **Atomic transfer:** lock both wallets, debit (validates) then credit; any failure happens before mutation.
- **Deadlock avoidance:** acquire locks in a **global order** (wallet id) — A→B and B→A threads can't wait on each other.
- **Idempotency:** `computeIfAbsent` on the request id executes the operation at most once and returns the same result on retries (a production system stores this in the DB with a unique constraint — see [[idempotency]]).
- **Money:** `long` paise; invariant check in tests: total money is conserved across transfers.
- **Ledger:** this keeps a transaction list; a real wallet uses a **double-entry ledger** and derives balances — see [[payment-system]].
- **Extensions:** KYC tiers and limits (Strategy), merchant payments with fees, refunds (reverse transactions), cashback (Observer on successful payment), statements with pagination.
