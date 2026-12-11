---
id: snake-ladder
title: Design Snake and Ladder
level: Easy
companies: Flipkart, Amazon, Microsoft, Swiggy, PhonePe, Ola, Zomato
summary: A classic machine-coding warm-up — board, snakes, ladders, dice strategy, players and turn management, with clean extensibility.
---
## 1. Requirements

- Board of 100 cells; snakes (head → tail, moves down) and ladders (bottom → top, moves up).
- 2+ players take turns rolling a die (1–6); move forward by the roll; must land exactly on 100 to win (overshoot = stay).
- Landing on a snake head/ladder bottom moves you to its other end (chains allowed).
- Configurable: board size, number of dice, rules (e.g. extra turn on 6, three 6s forfeit).
- Print each move; announce the winner.

## 2. Model

```mermaid
classDiagram
  class Game {
    -Board board
    -Deque~Player~ turns
    -Dice dice
    +play() Player
  }
  class Board {
    -int size
    -Map~Integer,Integer~ jumps
    +destination(int pos) int
  }
  class Player { <<record>> name }
  class Dice { <<interface>> +roll() int }
  Dice <|.. RandomDice
  Dice <|.. FixedSequenceDice
  Game --> Board
  Game --> Dice
  Game o-- Player
```

Snakes and ladders are both just **jumps** (`from → to`); the board validates them. `Dice` is a Strategy (a seeded/fixed dice makes tests deterministic).

## 3. Code

```java
public record Player(String name) {}

public interface Dice { int roll(); }
public final class RandomDice implements Dice {
    private final int count; private final Random random;
    public RandomDice(int count, long seed) { this.count = count; this.random = new Random(seed); }
    public int roll() { int s = 0; for (int i = 0; i < count; i++) s += 1 + random.nextInt(6); return s; }
}
public final class FixedSequenceDice implements Dice {               // for tests
    private final Iterator<Integer> it;
    public FixedSequenceDice(List<Integer> rolls) { this.it = rolls.iterator(); }
    public int roll() { return it.next(); }
}

public final class Board {
    private final int size; private final Map<Integer, Integer> jumps = new HashMap<>();
    public Board(int size) { this.size = size; }
    public Board snake(int head, int tail) { return jump(head, tail, head > tail, "snake"); }
    public Board ladder(int bottom, int top) { return jump(bottom, top, top > bottom, "ladder"); }
    private Board jump(int from, int to, boolean valid, String kind) {
        if (!valid || from <= 1 || from >= size || to < 1 || to > size) throw new IllegalArgumentException("Invalid " + kind + " " + from + "→" + to);
        if (jumps.containsKey(from)) throw new IllegalArgumentException("Cell " + from + " already has a jump");
        jumps.put(from, to); return this;
    }
    public int destination(int pos) {
        Set<Integer> seen = new HashSet<>();
        while (jumps.containsKey(pos)) {                              // follow chains, guard against cycles
            if (!seen.add(pos)) throw new IllegalStateException("Jump cycle at " + pos);
            pos = jumps.get(pos);
        }
        return pos;
    }
    public int size() { return size; }
}

public final class Game {
    private final Board board; private final Dice dice;
    private final Deque<Player> turns; private final Map<Player, Integer> positions = new HashMap<>();
    public Game(Board board, Dice dice, List<Player> players) {
        if (players.size() < 2) throw new IllegalArgumentException("Need at least 2 players");
        this.board = board; this.dice = dice; this.turns = new ArrayDeque<>(players);
        players.forEach(p -> positions.put(p, 0));
    }

    public Player play() {
        while (true) {
            Player p = turns.poll();
            int roll = dice.roll(), from = positions.get(p), target = from + roll;
            if (target > board.size()) {                              // must land exactly
                System.out.printf("%s rolled %d, stays at %d%n", p.name(), roll, from);
            } else {
                int to = board.destination(target);
                positions.put(p, to);
                System.out.printf("%s rolled %d: %d → %d%s%n", p.name(), roll, from, to, to != target ? " (via " + target + ")" : "");
                if (to == board.size()) { System.out.println(p.name() + " wins!"); return p; }
            }
            turns.offer(p);
        }
    }
}

public class Main {
    public static void main(String[] args) {
        Board board = new Board(100)
            .snake(99, 54).snake(70, 55).snake(52, 42).snake(25, 2).snake(95, 72)
            .ladder(6, 25).ladder(11, 40).ladder(60, 85).ladder(46, 90).ladder(17, 69);
        Game game = new Game(board, new RandomDice(1, 42), List.of(new Player("Gaurav"), new Player("Sagar")));
        game.play();
    }
}
```

## 4. Extensibility talking points

| Change | Where |
|---|---|
| Two dice / crooked dice | New `Dice` implementation |
| Extra turn on 6, three 6s forfeit | A `TurnRule` strategy consulted by `Game` |
| Special cells (teleport, freeze) | Generalise `jumps` into `Cell` effects (Strategy per cell) |
| Multiple winners (play until one left) | Remove winners from `turns` instead of returning |
| Undo last move | Command pattern for moves |

> [!INTERVIEW] Machine-coding rounds grade this on **clean separation (Board/Dice/Game), validation (invalid snakes, overlaps, cycles), deterministic testability (injectable dice), and readable output** — finish it fully in ~45 minutes.
