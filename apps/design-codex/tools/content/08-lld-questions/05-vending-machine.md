---
id: vending-machine
title: Design a Vending Machine
level: Medium
companies: Amazon, Microsoft, Google, Adobe, Walmart, Oracle, Paytm
summary: The canonical State-pattern problem — coins/notes, product selection, change-making with limited denominations, refunds and restocking.
---
## 1. Requirements

- Machine holds products in slots (code → product, price, quantity).
- User inserts coins/notes (₹1, 2, 5, 10, 20, 50, 100), selects a product.
- Dispense if enough money and stock; return change using **available** denominations (machine has a limited coin inventory).
- Cancel → refund inserted money. Out-of-stock and "exact change only" situations handled.
- Admin restocks products and coins.

## 2. States

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> HasMoney: insert(coin)
  HasMoney --> HasMoney: insert(coin)
  HasMoney --> Idle: select → dispense + change
  HasMoney --> Idle: cancel → refund
  HasMoney --> HasMoney: select fails (insufficient / sold out / no change)
  Idle --> Maintenance: admin
  Maintenance --> Idle: done
```

```mermaid
classDiagram
  class VendingMachine {
    -State state
    -Inventory inventory
    -CoinBox coins
    -int balance
    +insert(Coin c)
    +select(String code) Dispense
    +cancel() List~Coin~
  }
  class State { <<interface>> }
  State <|.. IdleState
  State <|.. HasMoneyState
  State <|.. MaintenanceState
  class CoinBox { +makeChange(int amount) Optional~List~ }
  VendingMachine --> State
  VendingMachine --> CoinBox
  VendingMachine --> Inventory
```

**Patterns:** State (behaviour per state), Strategy (change-making algorithm — extension).

## 3. Code

```java
public enum Coin {
    ONE(1), TWO(2), FIVE(5), TEN(10), TWENTY(20), FIFTY(50), HUNDRED(100);
    final int value; Coin(int v) { value = v; }
}
public record Product(String code, String name, int price) {}
public record Dispense(Product product, List<Coin> change) {}

final class Inventory {
    private final Map<String, Product> products = new HashMap<>();
    private final Map<String, Integer> stock = new HashMap<>();
    void add(Product p, int qty) { products.put(p.code(), p); stock.merge(p.code(), qty, Integer::sum); }
    Product product(String code) { Product p = products.get(code); if (p == null) throw new IllegalArgumentException("Invalid code " + code); return p; }
    boolean inStock(String code) { return stock.getOrDefault(code, 0) > 0; }
    void take(String code) { stock.merge(code, -1, Integer::sum); }
}

final class CoinBox {
    private final EnumMap<Coin, Integer> coins = new EnumMap<>(Coin.class);
    void add(Coin c, int n) { coins.merge(c, n, Integer::sum); }
    void addAll(List<Coin> cs) { cs.forEach(c -> add(c, 1)); }

    /** Greedy change from available coins (works for Indian denominations); returns empty if impossible. */
    Optional<List<Coin>> makeChange(int amount) {
        List<Coin> out = new ArrayList<>();
        EnumMap<Coin, Integer> copy = new EnumMap<>(coins);
        Coin[] desc = Coin.values(); 
        for (int i = desc.length - 1; i >= 0 && amount > 0; i--) {
            Coin c = desc[i];
            while (amount >= c.value && copy.getOrDefault(c, 0) > 0) { amount -= c.value; copy.merge(c, -1, Integer::sum); out.add(c); }
        }
        if (amount != 0) return Optional.empty();
        coins.clear(); coins.putAll(copy);                       // commit only if change is possible
        return Optional.of(out);
    }
}

interface State {
    default void insert(VendingMachine m, Coin c) { throw new IllegalStateException("Cannot insert now"); }
    default Dispense select(VendingMachine m, String code) { throw new IllegalStateException("Insert money first"); }
    default List<Coin> cancel(VendingMachine m) { return List.of(); }
}

final class IdleState implements State {
    public void insert(VendingMachine m, Coin c) { m.accept(c); m.setState(new HasMoneyState()); }
}

final class HasMoneyState implements State {
    public void insert(VendingMachine m, Coin c) { m.accept(c); }
    public Dispense select(VendingMachine m, String code) {
        Product p = m.inventory().product(code);
        if (!m.inventory().inStock(code)) throw new IllegalStateException(p.name() + " is sold out");
        if (m.balance() < p.price()) throw new IllegalStateException("Insert ₹" + (p.price() - m.balance()) + " more");
        List<Coin> change = m.coinBox().makeChange(m.balance() - p.price())
            .orElseThrow(() -> new IllegalStateException("Cannot make change, use exact amount"));
        m.inventory().take(code);
        m.resetSession();
        m.setState(new IdleState());
        return new Dispense(p, change);
    }
    public List<Coin> cancel(VendingMachine m) {
        List<Coin> refund = m.sessionCoins();                   // refund exactly the coins inserted
        m.removeSessionCoinsFromBox();
        m.resetSession(); m.setState(new IdleState());
        return refund;
    }
}

final class MaintenanceState implements State { }                 // everything rejected via defaults

public final class VendingMachine {
    private State state = new IdleState();
    private final Inventory inventory = new Inventory();
    private final CoinBox coinBox = new CoinBox();
    private final List<Coin> session = new ArrayList<>();
    private int balance;

    public synchronized void insert(Coin c) { state.insert(this, c); }
    public synchronized Dispense select(String code) { return state.select(this, code); }
    public synchronized List<Coin> cancel() { return state.cancel(this); }
    public synchronized void startMaintenance() { if (balance > 0) throw new IllegalStateException("Session active"); state = new MaintenanceState(); }
    public synchronized void endMaintenance() { state = new IdleState(); }
    public synchronized void restock(Product p, int qty) { requireMaintenance(); inventory.add(p, qty); }
    public synchronized void loadCoins(Coin c, int n) { requireMaintenance(); coinBox.add(c, n); }
    private void requireMaintenance() { if (!(state instanceof MaintenanceState)) throw new IllegalStateException("Enter maintenance first"); }

    // used by states
    void accept(Coin c) { session.add(c); coinBox.add(c, 1); balance += c.value; }
    void setState(State s) { state = s; }
    int balance() { return balance; }
    Inventory inventory() { return inventory; }
    CoinBox coinBox() { return coinBox; }
    List<Coin> sessionCoins() { return List.copyOf(session); }
    void removeSessionCoinsFromBox() { session.forEach(c -> coinBox.add(c, -1)); }
    void resetSession() { session.clear(); balance = 0; }
}

public class Main {
    public static void main(String[] args) {
        VendingMachine vm = new VendingMachine();
        vm.startMaintenance();
        vm.restock(new Product("A1", "Water", 20), 5);
        vm.restock(new Product("B2", "Chips", 35), 2);
        vm.loadCoins(Coin.FIVE, 10); vm.loadCoins(Coin.TEN, 10); vm.loadCoins(Coin.ONE, 10);
        vm.endMaintenance();

        vm.insert(Coin.FIFTY);
        System.out.println(vm.select("B2"));                     // Chips + change 15
        vm.insert(Coin.TEN);
        try { vm.select("A1"); } catch (IllegalStateException e) { System.out.println(e.getMessage()); }
        System.out.println("Refund: " + vm.cancel());
    }
}
```

## 4. Discussion

- **State pattern** removes `switch(state)` from every method; adding "Dispensing" (motor running) or "Maintenance" is a new class.
- **Change-making:** greedy is optimal for canonical coin systems (Indian/US); for arbitrary denominations use DP (coin change with limited counts). Check change **before** dispensing and commit coin removal only when possible.
- **Refund exactly what was inserted** on cancel (users expect their coins back).
- **Thread-safety:** one physical machine = one user at a time, but methods are synchronised so a UI thread and an admin thread can't corrupt state.
- **Extensions:** card/UPI payments (payment strategy), multiple quantities, timeouts that auto-refund, telemetry (Observer for low-stock alerts).
