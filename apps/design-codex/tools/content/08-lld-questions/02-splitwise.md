---
id: splitwise
title: Design Splitwise (Expense Sharing)
level: Medium
companies: Flipkart, Amazon, Microsoft, Goldman Sachs, PhonePe, Razorpay, Atlassian, Swiggy
summary: Users, groups and expenses split equally, exactly or by percentage; balances; settle-up; and simplifying debts with minimum transactions.
---
A machine-coding favourite. The interviewer checks modelling (expense vs split vs balance), the Strategy pattern for split types, money precision, and the debt-simplification algorithm.

## 1. Requirements

- Users and groups; add an expense paid by one user, split among participants:
  - **EQUAL** — divide equally (handle remainders: ₹100 / 3).
  - **EXACT** — explicit amounts that must sum to the total.
  - **PERCENT** — percentages that must sum to 100.
- Show balances: who owes whom and how much (per user, per group).
- Settle up (record a payment between two users).
- **Simplify debts:** minimise the number of transactions to settle a group.
- Out of scope: currencies conversion, receipts, notifications (mention as extension).

## 2. Model

```mermaid
classDiagram
  class User {
    <<record>>
    id
    name
  }
  class Expense {
    -String id
    -User paidBy
    -long amountPaise
    -List~Split~ splits
    -String description
  }
  class Split {
    <<record>>
    user
    amountPaise
  }
  class SplitStrategy {
    <<interface>>
    +split(long total, List~User~ users, List~Double~ values) List~Split~
  }
  SplitStrategy <|.. EqualSplit
  SplitStrategy <|.. ExactSplit
  SplitStrategy <|.. PercentSplit
  class BalanceSheet {
    -Map net
    +apply(Expense e)
    +settle(User from, User to, long amount)
    +owes(User u) Map
  }
  class ExpenseService {
    +addExpense(...)
    +simplify() List~Transfer~
  }
  Expense "1" *-- "1..*" Split
  ExpenseService --> SplitStrategy
  ExpenseService --> BalanceSheet
```

Key decisions:
- **Money in paise (`long`)**, never `double`.
- `BalanceSheet` stores pairwise debts `debts[a][b] = amount a owes b` (net, one direction only).
- Split calculation is a **Strategy** chosen by split type (with a factory/registry).

## 3. Code

```java
public record User(String id, String name) {}
public record Split(User user, long amountPaise) {}
public record Transfer(User from, User to, long amountPaise) {
    @Override public String toString() { return from.name() + " pays " + to.name() + " ₹" + String.format("%.2f", amountPaise / 100.0); }
}

public final class Expense {
    private final String id; private final User paidBy; private final long amountPaise;
    private final List<Split> splits; private final String description;
    public Expense(String id, User paidBy, long amountPaise, List<Split> splits, String description) {
        long sum = splits.stream().mapToLong(Split::amountPaise).sum();
        if (sum != amountPaise) throw new IllegalArgumentException("Splits sum " + sum + " != total " + amountPaise);
        this.id = id; this.paidBy = paidBy; this.amountPaise = amountPaise; this.splits = List.copyOf(splits); this.description = description;
    }
    public User paidBy() { return paidBy; } public List<Split> splits() { return splits; } public String description() { return description; }
}

// ---------- strategies ----------
public enum SplitType { EQUAL, EXACT, PERCENT }

public interface SplitStrategy { List<Split> split(long totalPaise, List<User> users, List<Double> values); }

public final class EqualSplit implements SplitStrategy {
    public List<Split> split(long total, List<User> users, List<Double> ignored) {
        long base = total / users.size(), remainder = total % users.size();
        List<Split> out = new ArrayList<>();
        for (int i = 0; i < users.size(); i++)
            out.add(new Split(users.get(i), base + (i < remainder ? 1 : 0)));   // spread leftover paise
        return out;
    }
}

public final class ExactSplit implements SplitStrategy {
    public List<Split> split(long total, List<User> users, List<Double> amounts) {
        if (amounts.size() != users.size()) throw new IllegalArgumentException("one amount per user");
        List<Split> out = new ArrayList<>();
        for (int i = 0; i < users.size(); i++) out.add(new Split(users.get(i), Math.round(amounts.get(i) * 100)));
        return out;                                          // Expense constructor validates the sum
    }
}

public final class PercentSplit implements SplitStrategy {
    public List<Split> split(long total, List<User> users, List<Double> percents) {
        double sum = percents.stream().mapToDouble(Double::doubleValue).sum();
        if (Math.abs(sum - 100.0) > 1e-6) throw new IllegalArgumentException("percentages must sum to 100");
        List<Split> out = new ArrayList<>(); long allocated = 0;
        for (int i = 0; i < users.size(); i++) {
            long share = (i == users.size() - 1) ? total - allocated : Math.round(total * percents.get(i) / 100.0);
            allocated += share; out.add(new Split(users.get(i), share));      // last person absorbs rounding
        }
        return out;
    }
}

// ---------- balances ----------
public final class BalanceSheet {
    // debts.get(a).get(b) = amount a owes b (kept in one direction only)
    private final Map<User, Map<User, Long>> debts = new HashMap<>();

    public synchronized void apply(Expense e) {
        for (Split s : e.splits())
            if (!s.user().equals(e.paidBy())) addDebt(s.user(), e.paidBy(), s.amountPaise());
    }
    public synchronized void settle(User from, User to, long amount) { addDebt(to, from, amount); }   // payment reduces from's debt

    private void addDebt(User debtor, User creditor, long amount) {
        long reverse = get(creditor, debtor);                // net against the opposite direction first
        if (reverse >= amount) { put(creditor, debtor, reverse - amount); return; }
        put(creditor, debtor, 0);
        put(debtor, creditor, get(debtor, creditor) + amount - reverse);
    }
    private long get(User a, User b) { return debts.getOrDefault(a, Map.of()).getOrDefault(b, 0L); }
    private void put(User a, User b, long v) {
        if (v == 0) { Map<User, Long> m = debts.get(a); if (m != null) m.remove(b); }
        else debts.computeIfAbsent(a, k -> new HashMap<>()).put(b, v);
    }

    public synchronized List<Transfer> allDebts() {
        List<Transfer> out = new ArrayList<>();
        debts.forEach((a, m) -> m.forEach((b, v) -> out.add(new Transfer(a, b, v))));
        return out;
    }
    /** Net position per user: positive = is owed money, negative = owes money. */
    public synchronized Map<User, Long> netBalances() {
        Map<User, Long> net = new HashMap<>();
        debts.forEach((a, m) -> m.forEach((b, v) -> { net.merge(a, -v, Long::sum); net.merge(b, v, Long::sum); }));
        return net;
    }
}

// ---------- service ----------
public final class ExpenseService {
    private final Map<SplitType, SplitStrategy> strategies = Map.of(
        SplitType.EQUAL, new EqualSplit(), SplitType.EXACT, new ExactSplit(), SplitType.PERCENT, new PercentSplit());
    private final BalanceSheet sheet = new BalanceSheet();
    private final List<Expense> expenses = new CopyOnWriteArrayList<>();
    private final AtomicLong seq = new AtomicLong();

    public Expense addExpense(User paidBy, double amountRupees, SplitType type, List<User> users, List<Double> values, String desc) {
        long total = Math.round(amountRupees * 100);
        List<Split> splits = strategies.get(type).split(total, users, values);
        Expense e = new Expense("E" + seq.incrementAndGet(), paidBy, total, splits, desc);
        expenses.add(e);
        sheet.apply(e);
        return e;
    }
    public void settleUp(User from, User to, double rupees) { sheet.settle(from, to, Math.round(rupees * 100)); }
    public List<Transfer> balances() { return sheet.allDebts(); }

    /** Greedy: repeatedly match the largest creditor with the largest debtor. */
    public List<Transfer> simplify() {
        PriorityQueue<Map.Entry<User, Long>> creditors = new PriorityQueue<>((x, y) -> Long.compare(y.getValue(), x.getValue()));
        PriorityQueue<Map.Entry<User, Long>> debtors   = new PriorityQueue<>((x, y) -> Long.compare(x.getValue(), y.getValue()));
        sheet.netBalances().forEach((u, v) -> {
            if (v > 0) creditors.add(new AbstractMap.SimpleEntry<>(u, v));
            else if (v < 0) debtors.add(new AbstractMap.SimpleEntry<>(u, v));
        });
        List<Transfer> out = new ArrayList<>();
        while (!creditors.isEmpty() && !debtors.isEmpty()) {
            var c = creditors.poll(); var d = debtors.poll();
            long amt = Math.min(c.getValue(), -d.getValue());
            out.add(new Transfer(d.getKey(), c.getKey(), amt));
            if (c.getValue() - amt > 0) creditors.add(new AbstractMap.SimpleEntry<>(c.getKey(), c.getValue() - amt));
            if (d.getValue() + amt < 0) debtors.add(new AbstractMap.SimpleEntry<>(d.getKey(), d.getValue() + amt));
        }
        return out;
    }
}

public class Main {
    public static void main(String[] args) {
        User a = new User("u1", "Asha"), b = new User("u2", "Bala"), c = new User("u3", "Chirag"), d = new User("u4", "Divya");
        ExpenseService svc = new ExpenseService();
        svc.addExpense(a, 1000, SplitType.EQUAL, List.of(a, b, c, d), List.of(), "Dinner");
        svc.addExpense(b, 600, SplitType.EXACT, List.of(a, c), List.of(200.0, 400.0), "Cab");
        svc.addExpense(c, 300, SplitType.PERCENT, List.of(a, b, d), List.of(50.0, 25.0, 25.0), "Snacks");
        System.out.println("Pairwise debts: " + svc.balances());
        System.out.println("Simplified:     " + svc.simplify());
    }
}
```

## 4. Simplify debts — the algorithm

1. Compute each user's **net balance** = total owed to them − total they owe.
2. Users with positive net are creditors, negative are debtors; the sums cancel to zero.
3. Greedy: settle the **largest debtor against the largest creditor**, push back any remainder; repeat. Produces at most **n − 1** transactions, O(n log n).

> [!NOTE] Finding the true **minimum** number of transactions is NP-hard (it reduces to finding the maximum number of zero-sum subsets). The greedy approach is what Splitwise-style apps use and what interviewers expect; mention the exact backtracking solution for small n (LeetCode 465, "Optimal Account Balancing").

## 5. Concurrency & scale notes

- `BalanceSheet` methods are synchronised — balance updates from concurrent expenses are consistent. At larger scale use per-group locks or keep balances per group.
- In a real service: expenses are the **source of truth** (append-only); balances are a derived projection that can be recomputed; edits = reversal + new expense (like a ledger).

## 6. Extensions

- Groups: maintain a `BalanceSheet` per group plus an overall view.
- Shares-based split (2:1:1) → new `ShareSplit` strategy.
- Edit/delete expense → reverse its splits.
- Notifications → Observer on expense added.
- Multi-currency → `Money` with currency + FX at time of expense.

> [!INTERVIEW] Interviewers look for: **paise not doubles**, **remainder handling in equal split**, **validation of exact/percent splits**, **Strategy for split types**, **netting balances** and the **greedy simplification with its complexity and NP-hard caveat**.
