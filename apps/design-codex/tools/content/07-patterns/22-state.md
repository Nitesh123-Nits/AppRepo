---
id: state
title: State
summary: Let an object change its behaviour when its internal state changes, replacing state-flag conditionals — vending machines, orders, documents.
---
**Category:** Behavioral · **Intent:** allow an object to alter its behaviour when its internal state changes; the object will appear to change its class.

## Problem

A vending machine's response to `insertCoin`, `selectProduct`, `dispense`, `cancel` depends on whether it's idle, has money, is dispensing, or is out of stock. Implementing this with flags gives every method a big `switch (state)` — and every new state edits every method.

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> HasMoney: insertCoin
  HasMoney --> HasMoney: insertCoin
  HasMoney --> Dispensing: selectProduct (enough money, in stock)
  HasMoney --> Idle: cancel / refund
  Dispensing --> Idle: dispensed + change
  Idle --> OutOfStock: inventory empty
  OutOfStock --> Idle: restock
```

```mermaid
classDiagram
  class VendingMachine {
    -MachineState state
    -int balance
    +insertCoin(int amount)
    +select(String code)
    +cancel()
    ~setState(MachineState s)
  }
  class MachineState {
    <<interface>>
    +insertCoin(VendingMachine m, int amount)
    +select(VendingMachine m, String code)
    +cancel(VendingMachine m)
  }
  MachineState <|.. IdleState
  MachineState <|.. HasMoneyState
  MachineState <|.. OutOfStockState
  VendingMachine --> MachineState
```

## Code

```java
public interface MachineState {
    default void insertCoin(VendingMachine m, int amount) { throw new IllegalStateException("Cannot insert coin now"); }
    default void select(VendingMachine m, String code)    { throw new IllegalStateException("Insert money first"); }
    default void cancel(VendingMachine m)                 { /* nothing to cancel */ }
}

public final class IdleState implements MachineState {
    public void insertCoin(VendingMachine m, int amount) { m.addBalance(amount); m.setState(new HasMoneyState()); }
}

public final class HasMoneyState implements MachineState {
    public void insertCoin(VendingMachine m, int amount) { m.addBalance(amount); }
    public void select(VendingMachine m, String code) {
        Product p = m.inventory().get(code);
        if (p == null || p.quantity() == 0) throw new IllegalStateException("Sold out: " + code);
        if (m.balance() < p.price()) throw new IllegalStateException("Insert " + (p.price() - m.balance()) + " more");
        m.inventory().decrement(code);
        m.returnChange(m.balance() - p.price());
        m.resetBalance();
        m.setState(m.inventory().isEmpty() ? new OutOfStockState() : new IdleState());
    }
    public void cancel(VendingMachine m) { m.returnChange(m.balance()); m.resetBalance(); m.setState(new IdleState()); }
}

public final class OutOfStockState implements MachineState {
    public void insertCoin(VendingMachine m, int amount) { m.returnChange(amount); throw new IllegalStateException("Out of stock"); }
}

public final class VendingMachine {
    private MachineState state = new IdleState();
    private int balance;
    private final Inventory inventory;
    public VendingMachine(Inventory inv) { this.inventory = inv; }

    public synchronized void insertCoin(int amount) { state.insertCoin(this, amount); }   // delegate to current state
    public synchronized void select(String code) { state.select(this, code); }
    public synchronized void cancel() { state.cancel(this); }

    void setState(MachineState s) { this.state = s; }
    void addBalance(int a) { balance += a; }
    void resetBalance() { balance = 0; }
    int balance() { return balance; }
    Inventory inventory() { return inventory; }
    void returnChange(int amount) { if (amount > 0) System.out.println("Returning " + amount); }
}
```

States are stateless here, so they could be singletons/enum constants. Full problem in [[vending-machine]].

## Enum-based state machine (compact alternative)

```java
enum OrderStatus {
    CREATED   { Set<OrderStatus> next() { return EnumSet.of(PAID, CANCELLED); } },
    PAID      { Set<OrderStatus> next() { return EnumSet.of(SHIPPED, REFUNDED); } },
    SHIPPED   { Set<OrderStatus> next() { return EnumSet.of(DELIVERED); } },
    DELIVERED { Set<OrderStatus> next() { return EnumSet.noneOf(OrderStatus.class); } },
    CANCELLED { Set<OrderStatus> next() { return EnumSet.noneOf(OrderStatus.class); } },
    REFUNDED  { Set<OrderStatus> next() { return EnumSet.noneOf(OrderStatus.class); } };
    abstract Set<OrderStatus> next();
    OrderStatus transitionTo(OrderStatus target) {
        if (!next().contains(target)) throw new IllegalStateException(this + " → " + target + " not allowed");
        return target;
    }
}
```

Use the enum version when states mainly restrict **transitions**; use State classes when **behaviour** per state differs significantly.

## State vs Strategy

Same structure (context delegates to an interface). **Strategy** is chosen by the client and rarely changes; strategies are independent. **State** objects drive transitions themselves; the context's behaviour changes as it moves through a lifecycle.

## Real-world

Order/payment lifecycles, TCP connection states, document workflows (draft → review → published), media players, elevator controllers, Spring State Machine, workflow engines.
