---
id: chess
title: Design a Chess Game
level: Hard
companies: Amazon, Microsoft, Google, Adobe, Goldman Sachs, Uber
summary: Board, pieces with polymorphic move rules, move validation including check, turn management, move history and game states.
---
## 1. Requirements

- Standard 8×8 board, two players (WHITE, BLACK), six piece types with their movement rules.
- Validate moves: piece rules, path blocked, can't capture own piece, **can't leave own king in check**.
- Detect check, checkmate, stalemate; alternate turns; record move history.
- Scope in an interview: core rules first; castling, en passant and promotion as extensions (mention how they fit).

## 2. Model

```mermaid
classDiagram
  class Game {
    -Board board
    -Color turn
    -List~Move~ history
    -GameStatus status
    +move(Position from, Position to)
  }
  class Board {
    -Piece[][] grid
    +pieceAt(Position p) Piece
    +apply(Move m)
    +isInCheck(Color c) boolean
  }
  class Piece {
    <<abstract>>
    -Color color
    +canMove(Board b, Position from, Position to)* boolean
  }
  Piece <|-- King
  Piece <|-- Queen
  Piece <|-- Rook
  Piece <|-- Bishop
  Piece <|-- Knight
  Piece <|-- Pawn
  class Move { <<record>> from to piece captured }
  Game --> Board
  Game o-- Move
  Board o-- Piece
```

**Design choices:** polymorphic `Piece.canMove` (each piece knows its own geometry); `Board` knows occupancy and check detection; `Game` enforces turns, check legality and status. Sliding pieces share a helper for "path clear".

## 3. Code

```java
public enum Color { WHITE, BLACK; Color opponent() { return this == WHITE ? BLACK : WHITE; } }
public enum GameStatus { ACTIVE, CHECK, CHECKMATE, STALEMATE }
public record Position(int row, int col) {
    public boolean valid() { return row >= 0 && row < 8 && col >= 0 && col < 8; }
    @Override public String toString() { return "" + (char) ('a' + col) + (row + 1); }
}
public record Move(Position from, Position to, Piece piece, Piece captured) {}

public abstract class Piece {
    private final Color color;
    protected Piece(Color c) { color = c; }
    public Color color() { return color; }
    /** Geometry + path rules only; check legality is enforced by Game. */
    public abstract boolean canMove(Board b, Position from, Position to);
    public abstract char symbol();

    protected static boolean pathClear(Board b, Position from, Position to) {
        int dr = Integer.signum(to.row() - from.row()), dc = Integer.signum(to.col() - from.col());
        int r = from.row() + dr, c = from.col() + dc;
        while (r != to.row() || c != to.col()) { if (b.pieceAt(new Position(r, c)) != null) return false; r += dr; c += dc; }
        return true;
    }
}

final class King extends Piece { King(Color c) { super(c); } public char symbol() { return 'K'; }
    public boolean canMove(Board b, Position f, Position t) { return Math.max(Math.abs(f.row() - t.row()), Math.abs(f.col() - t.col())) == 1; } }
final class Rook extends Piece { Rook(Color c) { super(c); } public char symbol() { return 'R'; }
    public boolean canMove(Board b, Position f, Position t) { return (f.row() == t.row() || f.col() == t.col()) && pathClear(b, f, t); } }
final class Bishop extends Piece { Bishop(Color c) { super(c); } public char symbol() { return 'B'; }
    public boolean canMove(Board b, Position f, Position t) { return Math.abs(f.row() - t.row()) == Math.abs(f.col() - t.col()) && pathClear(b, f, t); } }
final class Queen extends Piece { Queen(Color c) { super(c); } public char symbol() { return 'Q'; }
    public boolean canMove(Board b, Position f, Position t) {
        boolean straight = f.row() == t.row() || f.col() == t.col();
        boolean diagonal = Math.abs(f.row() - t.row()) == Math.abs(f.col() - t.col());
        return (straight || diagonal) && pathClear(b, f, t); } }
final class Knight extends Piece { Knight(Color c) { super(c); } public char symbol() { return 'N'; }
    public boolean canMove(Board b, Position f, Position t) { int dr = Math.abs(f.row() - t.row()), dc = Math.abs(f.col() - t.col()); return dr * dc == 2; } }
final class Pawn extends Piece { Pawn(Color c) { super(c); } public char symbol() { return 'P'; }
    public boolean canMove(Board b, Position f, Position t) {
        int dir = color() == Color.WHITE ? 1 : -1, startRow = color() == Color.WHITE ? 1 : 6;
        int dr = t.row() - f.row(), dc = Math.abs(t.col() - f.col());
        Piece target = b.pieceAt(t);
        if (dc == 0 && target == null) {
            if (dr == dir) return true;
            return f.row() == startRow && dr == 2 * dir && b.pieceAt(new Position(f.row() + dir, f.col())) == null;
        }
        return dc == 1 && dr == dir && target != null;               // diagonal capture
    } }

public final class Board {
    private final Piece[][] grid = new Piece[8][8];
    public static Board standard() {
        Board b = new Board();
        Color[] colors = {Color.WHITE, Color.BLACK};
        for (Color c : colors) {
            int back = c == Color.WHITE ? 0 : 7, pawns = c == Color.WHITE ? 1 : 6;
            Piece[] order = {new Rook(c), new Knight(c), new Bishop(c), new Queen(c), new King(c), new Bishop(c), new Knight(c), new Rook(c)};
            for (int col = 0; col < 8; col++) { b.grid[back][col] = order[col]; b.grid[pawns][col] = new Pawn(c); }
        }
        return b;
    }
    public Piece pieceAt(Position p) { return grid[p.row()][p.col()]; }
    void set(Position p, Piece piece) { grid[p.row()][p.col()] = piece; }

    Position kingOf(Color c) {
        for (int r = 0; r < 8; r++) for (int col = 0; col < 8; col++)
            if (grid[r][col] instanceof King k && k.color() == c) return new Position(r, col);
        throw new IllegalStateException("No king");
    }
    public boolean isAttacked(Position target, Color byColor) {
        for (int r = 0; r < 8; r++) for (int c = 0; c < 8; c++) {
            Piece p = grid[r][c];
            if (p != null && p.color() == byColor && p.canMove(this, new Position(r, c), target)) return true;
        }
        return false;
    }
    public boolean isInCheck(Color c) { return isAttacked(kingOf(c), c.opponent()); }
}

public final class Game {
    private final Board board = Board.standard();
    private Color turn = Color.WHITE;
    private final Deque<Move> history = new ArrayDeque<>();
    private GameStatus status = GameStatus.ACTIVE;

    public GameStatus move(Position from, Position to) {
        if (status == GameStatus.CHECKMATE || status == GameStatus.STALEMATE) throw new IllegalStateException("Game over");
        if (!isLegal(from, to, turn)) throw new IllegalArgumentException("Illegal move " + from + "→" + to);
        Piece piece = board.pieceAt(from), captured = board.pieceAt(to);
        board.set(to, piece); board.set(from, null);
        history.push(new Move(from, to, piece, captured));
        turn = turn.opponent();
        boolean inCheck = board.isInCheck(turn), hasMove = hasAnyLegalMove(turn);
        status = !hasMove ? (inCheck ? GameStatus.CHECKMATE : GameStatus.STALEMATE) : (inCheck ? GameStatus.CHECK : GameStatus.ACTIVE);
        return status;
    }

    private boolean isLegal(Position from, Position to, Color side) {
        if (!from.valid() || !to.valid() || from.equals(to)) return false;
        Piece p = board.pieceAt(from), target = board.pieceAt(to);
        if (p == null || p.color() != side) return false;
        if (target != null && target.color() == side) return false;
        if (!p.canMove(board, from, to)) return false;
        board.set(to, p); board.set(from, null);                    // try the move…
        boolean leavesKingInCheck = board.isInCheck(side);
        board.set(from, p); board.set(to, target);                  // …and undo it
        return !leavesKingInCheck;
    }
    private boolean hasAnyLegalMove(Color side) {
        for (int r = 0; r < 8; r++) for (int c = 0; c < 8; c++)
            for (int r2 = 0; r2 < 8; r2++) for (int c2 = 0; c2 < 8; c2++)
                if (isLegal(new Position(r, c), new Position(r2, c2), side)) return true;
        return false;
    }
    public Deque<Move> history() { return history; }
}

public class Main {
    public static void main(String[] args) {
        Game g = new Game();                       // Fool's mate: 1. f3 e5 2. g4 Qh4#
        System.out.println(g.move(new Position(1, 5), new Position(2, 5)));
        System.out.println(g.move(new Position(6, 4), new Position(4, 4)));
        System.out.println(g.move(new Position(1, 6), new Position(3, 6)));
        System.out.println(g.move(new Position(7, 3), new Position(3, 7)));   // CHECKMATE
        try { g.move(new Position(1, 0), new Position(2, 0)); } catch (IllegalStateException e) { System.out.println(e.getMessage()); }
    }
}
```

## 4. Discussion

- **Polymorphism** for piece geometry; **Game** enforces cross-cutting rules (turn, own-king safety). Avoid putting check logic into each piece.
- Legal-move check by **simulate → test check → undo** is simple and correct; production engines use bitboards and incremental attack maps for speed.
- **Extensions:** castling (king + rook not moved, squares not attacked), en passant (needs last move from history), promotion (pawn reaching last rank → factory creates the chosen piece), draw rules (50-move, threefold repetition via position hashing), timers (chess clock per player), undo via `history` (Command/Memento).
- **Players:** `Player` interface with human/AI strategies; online play → server-authoritative state and Observer to push moves.
