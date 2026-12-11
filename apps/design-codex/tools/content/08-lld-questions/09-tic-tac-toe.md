---
id: tic-tac-toe
title: Design Tic-Tac-Toe (N×N)
level: Easy
companies: Amazon, Microsoft, Google, Adobe, Meta, Intuit
summary: N×N board, players, move validation, O(1) win detection with row/column/diagonal counters, and pluggable player strategies.
---
## 1. Requirements

- N×N board (default 3); two players with symbols X and O; alternate turns.
- Reject invalid moves (out of bounds, occupied, wrong turn, game over).
- Detect win (full row, column or diagonal) or draw.
- Players can be human or computer (pluggable).
- Bonus: O(1) win check per move.

## 2. Model

```mermaid
classDiagram
  class Game {
    -Board board
    -Player[] players
    -int turn
    -GameStatus status
    +move(int r, int c) GameStatus
  }
  class Board {
    -char[][] cells
    -int[] rows
    -int[] cols
    -int diag
    -int anti
    +place(int r, int c, int delta) boolean win
  }
  class Player { <<interface>> +symbol() char +nextMove(Board b) int[] }
  Player <|.. HumanPlayer
  Player <|.. RandomBot
  Game --> Board
  Game o-- Player
```

## 3. O(1) win detection

Keep a counter per row, per column, and for both diagonals. Player X adds +1, O adds −1. After placing at (r, c), a counter reaching **+N** or **−N** means that line is complete — no board scan.

## 4. Code

```java
public enum GameStatus { IN_PROGRESS, X_WON, O_WON, DRAW }

public final class Board {
    private final int n; private final char[][] cells; private int filled;
    private final int[] rows, cols; private int diag, anti;
    public Board(int n) { this.n = n; cells = new char[n][n]; rows = new int[n]; cols = new int[n]; }

    /** Places symbol; returns true if this move wins. delta = +1 for X, -1 for O. */
    public boolean place(int r, int c, char symbol, int delta) {
        if (r < 0 || c < 0 || r >= n || c >= n) throw new IllegalArgumentException("Out of bounds");
        if (cells[r][c] != 0) throw new IllegalArgumentException("Cell taken");
        cells[r][c] = symbol; filled++;
        rows[r] += delta; cols[c] += delta;
        if (r == c) diag += delta;
        if (r + c == n - 1) anti += delta;
        int target = delta * n;
        return rows[r] == target || cols[c] == target || diag == target || anti == target;
    }
    public boolean full() { return filled == n * n; }
    public boolean isFree(int r, int c) { return cells[r][c] == 0; }
    public int size() { return n; }
    @Override public String toString() {
        StringBuilder sb = new StringBuilder();
        for (char[] row : cells) { for (char ch : row) sb.append(ch == 0 ? '.' : ch).append(' '); sb.append('\n'); }
        return sb.toString();
    }
}

public interface Player { char symbol(); int[] nextMove(Board b); }

public final class RandomBot implements Player {
    private final char symbol; private final Random rnd;
    public RandomBot(char symbol, long seed) { this.symbol = symbol; this.rnd = new Random(seed); }
    public char symbol() { return symbol; }
    public int[] nextMove(Board b) {
        while (true) { int r = rnd.nextInt(b.size()), c = rnd.nextInt(b.size()); if (b.isFree(r, c)) return new int[]{r, c}; }
    }
}

public final class Game {
    private final Board board; private final Player[] players; private int turn = 0;
    private GameStatus status = GameStatus.IN_PROGRESS;
    public Game(int n, Player x, Player o) { board = new Board(n); players = new Player[]{x, o}; }

    public GameStatus move(int r, int c) {
        if (status != GameStatus.IN_PROGRESS) throw new IllegalStateException("Game over: " + status);
        Player p = players[turn];
        boolean won = board.place(r, c, p.symbol(), turn == 0 ? 1 : -1);
        if (won) status = turn == 0 ? GameStatus.X_WON : GameStatus.O_WON;
        else if (board.full()) status = GameStatus.DRAW;
        else turn = 1 - turn;
        return status;
    }
    public GameStatus playOut() {
        while (status == GameStatus.IN_PROGRESS) { int[] m = players[turn].nextMove(board); move(m[0], m[1]); }
        return status;
    }
    public Board board() { return board; }
}

public class Main {
    public static void main(String[] args) {
        Game g = new Game(3, new RandomBot('X', 1), new RandomBot('O', 2));
        g.move(0, 0); g.move(1, 1); g.move(0, 1); g.move(2, 2);
        System.out.println(g.move(0, 2));                            // X completes the top row → X_WON
        System.out.println(g.board());
        Game auto = new Game(4, new RandomBot('X', 7), new RandomBot('O', 9));
        System.out.println("4x4 bots: " + auto.playOut());
    }
}
```

## 5. Discussion

- **O(n) memory, O(1) per move** win detection vs O(n²) board scan.
- **Strategy for players:** `HumanPlayer` (reads input), `RandomBot`, `MinimaxBot` (optimal for 3×3 — mention alpha-beta pruning).
- **Generalisation:** "K in a row on an N×M board" (Gomoku) breaks the counter trick — check the 4 directions from the last move in O(K).
- **Undo:** Command pattern storing moves; reverse counters on undo.
- **Multiplayer over network:** game state on the server, moves validated server-side, Observer to push updates.
