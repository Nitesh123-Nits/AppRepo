---
id: atm
title: Design an ATM
level: Medium
companies: Amazon, Microsoft, Goldman Sachs, JPMorgan, Visa, Oracle, Paytm
summary: Card and PIN authentication, balance enquiry, withdrawal with a cash-dispenser chain, deposits, and the ATM session state machine.
---
## 1. Requirements

- Insert card → enter PIN (3 attempts, then card retained/blocked) → choose: balance, withdraw, deposit, change PIN → eject card.
- Withdrawal: amount must be a multiple of ₹100, ≤ account balance and daily limit, and dispensable from the ATM's cash cassettes (₹2000, ₹500, ₹200, ₹100).
- Bank communication through an interface (the real bank is out of scope).
- Each transaction is recorded.

## 2. Model

```mermaid
classDiagram
  class Atm {
    -AtmState state
    -CashDispenser dispenser
    -BankService bank
    -Card card
    +insertCard(Card c)
    +enterPin(String pin)
    +withdraw(int amount)
    +balance() long
    +eject()
  }
  class AtmState { <<interface>> }
  AtmState <|.. IdleState
  AtmState <|.. CardInsertedState
  AtmState <|.. AuthenticatedState
  class CashDispenser {
    <<abstract>>
    -int denomination
    -int count
    -CashDispenser next
    +canDispense(int amt) boolean
    +dispense(int amt, Map out)
  }
  class BankService {
    <<interface>>
    +verifyPin(card, pin) boolean
    +debit(account, amount, txnId)
    +balance(account) long
  }
  Atm --> AtmState
  Atm --> CashDispenser
  Atm --> BankService
  CashDispenser --> CashDispenser : next
```

**Patterns:** State (session flow), Chain of Responsibility (denomination dispensers), Strategy/Adapter (bank network).

## 3. Code

```java
public record Card(String number, String accountId) {}
public record Txn(String id, String accountId, String type, long amount, Instant at) {}

public interface BankService {
    boolean verifyPin(Card card, String pin);
    long balance(String accountId);
    void debit(String accountId, long amount, String txnId);         // idempotent on txnId
    void credit(String accountId, long amount, String txnId);
}

/** In-memory bank for the demo. */
final class FakeBank implements BankService {
    private final Map<String, Long> balances = new ConcurrentHashMap<>();
    private final Map<String, String> pins = new ConcurrentHashMap<>();
    private final Set<String> appliedTxns = ConcurrentHashMap.newKeySet();
    void open(String account, String cardNo, String pin, long balance) { balances.put(account, balance); pins.put(cardNo, pin); }
    public boolean verifyPin(Card c, String pin) { return pin.equals(pins.get(c.number())); }
    public long balance(String a) { return balances.getOrDefault(a, 0L); }
    public void debit(String a, long amt, String txnId) {
        if (!appliedTxns.add(txnId)) return;                             // duplicate request
        balances.compute(a, (k, v) -> { if (v == null || v < amt) throw new IllegalStateException("Insufficient funds"); return v - amt; });
    }
    public void credit(String a, long amt, String txnId) { if (appliedTxns.add(txnId)) balances.merge(a, amt, Long::sum); }
}

// ---------- chain of responsibility for cash ----------
abstract class CashDispenser {
    private final int denomination; private int count; private CashDispenser next;
    CashDispenser(int denomination, int count) { this.denomination = denomination; this.count = count; }
    CashDispenser then(CashDispenser n) { this.next = n; return n; }

    /** Plan without mutating, so we never dispense a partial amount. */
    boolean plan(int amount, Map<Integer, Integer> out) {
        int use = Math.min(amount / denomination, count);
        int rest = amount - use * denomination;
        if (rest == 0) { if (use > 0) out.put(denomination, use); return true; }
        if (next == null) return false;
        // try using fewer notes of this denomination if the remainder can't be served downstream
        for (int u = use; u >= 0; u--) {
            Map<Integer, Integer> attempt = new LinkedHashMap<>(out);
            if (u > 0) attempt.put(denomination, u);
            if (next.plan(amount - u * denomination, attempt)) { out.clear(); out.putAll(attempt); return true; }
        }
        return false;
    }
    void commit(Map<Integer, Integer> plan) { count -= plan.getOrDefault(denomination, 0); if (next != null) next.commit(plan); }
    long total() { return (long) denomination * count + (next == null ? 0 : next.total()); }
}
final class NoteDispenser extends CashDispenser { NoteDispenser(int d, int c) { super(d, c); } }

// ---------- states ----------
interface AtmState {
    default void insertCard(Atm atm, Card c) { throw new IllegalStateException("Card already inserted"); }
    default void enterPin(Atm atm, String pin) { throw new IllegalStateException("Insert card first"); }
    default Map<Integer, Integer> withdraw(Atm atm, int amount) { throw new IllegalStateException("Not authenticated"); }
    default long balance(Atm atm) { throw new IllegalStateException("Not authenticated"); }
    default void eject(Atm atm) { atm.reset(); }
}

final class IdleState implements AtmState {
    public void insertCard(Atm atm, Card c) { atm.setCard(c); atm.setState(new CardInsertedState()); }
    public void eject(Atm atm) { }
}

final class CardInsertedState implements AtmState {
    private int attempts = 0;
    public void enterPin(Atm atm, String pin) {
        if (atm.bank().verifyPin(atm.card(), pin)) { atm.setState(new AuthenticatedState()); return; }
        if (++attempts >= 3) { atm.retainCard(); throw new IllegalStateException("Card retained after 3 wrong PINs"); }
        throw new IllegalArgumentException("Wrong PIN, " + (3 - attempts) + " attempts left");
    }
}

final class AuthenticatedState implements AtmState {
    private static final long DAILY_LIMIT = 25_000;
    private long withdrawnToday = 0;
    public long balance(Atm atm) { return atm.bank().balance(atm.card().accountId()); }
    public Map<Integer, Integer> withdraw(Atm atm, int amount) {
        if (amount <= 0 || amount % 100 != 0) throw new IllegalArgumentException("Amount must be a multiple of 100");
        if (withdrawnToday + amount > DAILY_LIMIT) throw new IllegalStateException("Daily limit exceeded");
        Map<Integer, Integer> plan = new LinkedHashMap<>();
        if (!atm.dispenser().plan(amount, plan)) throw new IllegalStateException("ATM cannot dispense this amount");
        String txnId = UUID.randomUUID().toString();
        atm.bank().debit(atm.card().accountId(), amount, txnId);        // debit first; if it fails nothing is dispensed
        atm.dispenser().commit(plan);                                   // then physically dispense
        withdrawnToday += amount;
        atm.log(new Txn(txnId, atm.card().accountId(), "WITHDRAW", amount, Instant.now()));
        return plan;
    }
}

public final class Atm {
    private AtmState state = new IdleState();
    private final CashDispenser dispenser; private final BankService bank;
    private Card card;
    private final List<Txn> journal = new ArrayList<>();
    public Atm(CashDispenser dispenser, BankService bank) { this.dispenser = dispenser; this.bank = bank; }

    public synchronized void insertCard(Card c) { state.insertCard(this, c); }
    public synchronized void enterPin(String pin) { state.enterPin(this, pin); }
    public synchronized Map<Integer, Integer> withdraw(int amount) { return state.withdraw(this, amount); }
    public synchronized long balance() { return state.balance(this); }
    public synchronized void eject() { state.eject(this); }

    void setState(AtmState s) { state = s; }
    void setCard(Card c) { card = c; }
    Card card() { return card; }
    BankService bank() { return bank; }
    CashDispenser dispenser() { return dispenser; }
    void log(Txn t) { journal.add(t); }
    void retainCard() { card = null; state = new IdleState(); }
    void reset() { card = null; state = new IdleState(); }
}

public class Main {
    public static void main(String[] args) {
        FakeBank bank = new FakeBank();
        bank.open("ACC1", "4111", "1234", 50_000);
        CashDispenser chain = new NoteDispenser(2000, 2);
        chain.then(new NoteDispenser(500, 10)).then(new NoteDispenser(200, 10)).then(new NoteDispenser(100, 10));
        Atm atm = new Atm(chain, bank);

        atm.insertCard(new Card("4111", "ACC1"));
        try { atm.enterPin("0000"); } catch (IllegalArgumentException e) { System.out.println(e.getMessage()); }
        atm.enterPin("1234");
        System.out.println("Dispensed " + atm.withdraw(5600));        // {2000=2, 500=3, 100=1}
        System.out.println("Balance " + atm.balance());
        atm.eject();
    }
}
```

## 4. Discussion

- **Plan then commit:** compute the note combination without mutating cassettes, debit the bank, then dispense — never dispense money that wasn't debited or debit without dispensing. Real ATMs also handle **"dispense failed after debit"** with an automatic reversal (credit with a compensating transaction id).
- The plan falls back to fewer large notes when needed (e.g. ₹600 with no ₹100 notes: 500+100 fails → 200×3).
- **Idempotent bank calls** with transaction ids — network retries can't double-debit.
- **Security:** PIN never stored in the ATM, verified by the bank (in reality encrypted PIN blocks via HSM); session timeouts eject the card.
- **Extensions:** deposits (cash acceptor, credit after counting), mini statement, PIN change, multiple languages, cardless UPI withdrawal (new authentication state).
