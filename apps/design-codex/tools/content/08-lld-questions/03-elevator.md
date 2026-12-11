---
id: elevator-system
title: Design an Elevator System
level: Hard
companies: Amazon, Microsoft, Google, Uber, Adobe, Oracle, Salesforce
summary: Multiple elevators, hall and cabin requests, a dispatcher strategy, elevator state machine and the SCAN/LOOK scheduling algorithm.
---
## 1. Requirements

- A building with N floors and M elevators.
- **Hall calls:** a person on a floor presses UP or DOWN.
- **Cabin calls:** a person inside presses a destination floor.
- A **dispatcher** assigns each hall call to the best elevator.
- Each elevator serves requests efficiently (don't zig-zag): continue in the current direction while there are requests ahead (LOOK algorithm), then reverse.
- States: IDLE, MOVING_UP, MOVING_DOWN, DOORS_OPEN; maintenance mode; capacity limit (mention).
- Simulation with discrete time steps is acceptable.

## 2. Model

```mermaid
classDiagram
  class ElevatorSystem {
    -List~Elevator~ elevators
    -DispatchStrategy dispatcher
    +hallCall(int floor, Direction d)
    +cabinCall(int elevatorId, int floor)
    +step()
  }
  class Elevator {
    -int id
    -int currentFloor
    -Direction direction
    -ElevatorState state
    -TreeSet~Integer~ upStops
    -TreeSet~Integer~ downStops
    +addStop(int floor)
    +step()
  }
  class DispatchStrategy {
    <<interface>>
    +choose(List~Elevator~ es, int floor, Direction d) Elevator
  }
  DispatchStrategy <|.. NearestSuitableDispatch
  ElevatorSystem "1" *-- "1..*" Elevator
  ElevatorSystem --> DispatchStrategy
```

```mermaid
stateDiagram-v2
  [*] --> IDLE
  IDLE --> MOVING_UP: stop above
  IDLE --> MOVING_DOWN: stop below
  MOVING_UP --> DOORS_OPEN: reached a stop
  MOVING_DOWN --> DOORS_OPEN: reached a stop
  DOORS_OPEN --> MOVING_UP: more stops above (direction up)
  DOORS_OPEN --> MOVING_DOWN: more stops below
  DOORS_OPEN --> IDLE: no stops
```

**Patterns:** State (elevator states), Strategy (dispatching), Command (requests as objects — extension), Observer (floor displays — extension).

## 3. Scheduling: LOOK

Each elevator keeps two sorted sets: stops above it (`upStops`) and below it (`downStops`). While moving up, it serves `upStops` in ascending order; when none remain above, it reverses and serves `downStops` descending. This avoids starvation and zig-zagging (like a disk arm — SCAN goes to the end; LOOK reverses at the last request).

## 4. Code

```java
public enum Direction { UP, DOWN, NONE }
public enum ElevatorState { IDLE, MOVING_UP, MOVING_DOWN, DOORS_OPEN }

public final class Elevator {
    private final int id, minFloor, maxFloor;
    private int floor = 0;
    private Direction direction = Direction.NONE;
    private ElevatorState state = ElevatorState.IDLE;
    private final TreeSet<Integer> upStops = new TreeSet<>(), downStops = new TreeSet<>();

    public Elevator(int id, int minFloor, int maxFloor) { this.id = id; this.minFloor = minFloor; this.maxFloor = maxFloor; }

    public synchronized void addStop(int target) {
        if (target < minFloor || target > maxFloor) throw new IllegalArgumentException("Bad floor " + target);
        if (target > floor) upStops.add(target);
        else if (target < floor) downStops.add(target);
        else if (state != ElevatorState.DOORS_OPEN) state = ElevatorState.DOORS_OPEN;   // already here
        if (direction == Direction.NONE) direction = target >= floor ? Direction.UP : Direction.DOWN;
    }

    /** One time tick: move one floor or open/close doors. */
    public synchronized void step() {
        if (state == ElevatorState.DOORS_OPEN) {                  // close doors, decide next direction
            state = ElevatorState.IDLE;
            chooseDirection();
            return;
        }
        if (direction == Direction.NONE) { chooseDirection(); if (direction == Direction.NONE) return; }
        floor += (direction == Direction.UP) ? 1 : -1;
        state = direction == Direction.UP ? ElevatorState.MOVING_UP : ElevatorState.MOVING_DOWN;
        boolean stopHere = direction == Direction.UP ? upStops.remove(floor) : downStops.remove(floor);
        if (stopHere) state = ElevatorState.DOORS_OPEN;
    }

    private void chooseDirection() {
        if (direction == Direction.UP && !upStops.isEmpty()) return;
        if (direction == Direction.DOWN && !downStops.isEmpty()) return;
        // reverse if the current direction is exhausted (LOOK)
        // stops recorded relative to an old position may now be on the other side: rebalance
        rebalance();
        if (!upStops.isEmpty() && (direction != Direction.DOWN || downStops.isEmpty())) direction = Direction.UP;
        else if (!downStops.isEmpty()) direction = Direction.DOWN;
        else { direction = Direction.NONE; state = ElevatorState.IDLE; }
    }
    private void rebalance() {
        List<Integer> all = new ArrayList<>(upStops); all.addAll(downStops);
        upStops.clear(); downStops.clear();
        for (int f : all) { if (f > floor) upStops.add(f); else if (f < floor) downStops.add(f); }
    }

    public synchronized int floor() { return floor; }
    public synchronized Direction direction() { return direction; }
    public synchronized ElevatorState state() { return state; }
    public synchronized int pendingStops() { return upStops.size() + downStops.size(); }
    public int id() { return id; }
    @Override public synchronized String toString() { return "E" + id + "@" + floor + " " + state + " up" + upStops + " down" + downStops; }
}

public interface DispatchStrategy { Elevator choose(List<Elevator> elevators, int floor, Direction dir); }

/** Prefer an idle elevator or one already moving toward the caller in the same direction; else the least busy. */
public final class NearestSuitableDispatch implements DispatchStrategy {
    public Elevator choose(List<Elevator> elevators, int floor, Direction dir) {
        return elevators.stream().min(Comparator.comparingInt(e -> cost(e, floor, dir))).orElseThrow();
    }
    private int cost(Elevator e, int floor, Direction dir) {
        int distance = Math.abs(e.floor() - floor);
        boolean onTheWay = (e.direction() == Direction.UP && dir == Direction.UP && e.floor() <= floor)
                        || (e.direction() == Direction.DOWN && dir == Direction.DOWN && e.floor() >= floor);
        if (e.direction() == Direction.NONE) return distance;              // idle
        if (onTheWay) return distance;                                     // will pass by anyway
        return distance + 2 * e.pendingStops() + 10;                       // must finish current sweep first
    }
}

public final class ElevatorSystem {
    private final List<Elevator> elevators;
    private final DispatchStrategy dispatcher;
    public ElevatorSystem(int count, int floors, DispatchStrategy dispatcher) {
        this.elevators = IntStream.range(0, count).mapToObj(i -> new Elevator(i, 0, floors - 1)).toList();
        this.dispatcher = dispatcher;
    }
    public Elevator hallCall(int floor, Direction dir) {
        Elevator e = dispatcher.choose(elevators, floor, dir);
        e.addStop(floor);
        return e;
    }
    public void cabinCall(int elevatorId, int floor) { elevators.get(elevatorId).addStop(floor); }
    public void step() { elevators.forEach(Elevator::step); }
    public List<Elevator> elevators() { return elevators; }
}

public class Main {
    public static void main(String[] args) {
        ElevatorSystem sys = new ElevatorSystem(2, 10, new NearestSuitableDispatch());
        Elevator e = sys.hallCall(5, Direction.UP);
        System.out.println("Hall call at 5 assigned to E" + e.id());
        sys.cabinCall(e.id(), 8);
        sys.hallCall(2, Direction.DOWN);
        for (int t = 1; t <= 12; t++) { sys.step(); System.out.println("t=" + t + " " + sys.elevators()); }
    }
}
```

## 5. Discussion points

- **Dispatch strategies:** nearest car, nearest suitable (direction-aware, above), zoning (elevators serve floor ranges), destination dispatch (passengers enter destination in the lobby; group by destination). All are `DispatchStrategy` implementations.
- **Hall call direction** matters: an elevator going up past floor 5 shouldn't pick up someone who pressed DOWN at 5.
- **Concurrency:** requests arrive from many threads (buttons) while a controller thread steps elevators → synchronised elevator methods (or a single-threaded controller consuming a request queue — simpler and deterministic).
- **Capacity / weight sensor**, **maintenance mode** (exclude from dispatch), **emergency** (go to ground floor, ignore calls), **door re-open** on obstruction — extra states/events.
- **Real-time vs simulation:** in interviews a tick-based `step()` simulation is acceptable and testable.

> [!INTERVIEW] The parts that impress: **two sorted stop sets per elevator implementing LOOK**, a **direction-aware cost function** for dispatch behind a Strategy, the **state diagram**, and handling of concurrency via a request queue or synchronised elevator state.
