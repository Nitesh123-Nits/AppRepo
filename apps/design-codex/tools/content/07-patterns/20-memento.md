---
id: memento
title: Memento
summary: Capture an object's internal state as a snapshot so it can be restored later, without breaking encapsulation — undo, checkpoints, drafts.
---
**Category:** Behavioral · **Intent:** without violating encapsulation, capture and externalise an object's internal state so that the object can be restored to this state later.

## Problem

An editor (or a game, or a form wizard) needs undo / "restore checkpoint". The history manager must store past states — but if it can read and write the editor's private fields, encapsulation is gone.

```mermaid
classDiagram
  class Editor {
    -String content
    -int cursor
    -String selectedStyle
    +save() Memento
    +restore(Memento m)
  }
  class Memento {
    <<immutable>>
    -String content
    -int cursor
    -String style
  }
  class History {
    -Deque~Memento~ snapshots
    +push(Memento m)
    +pop() Memento
  }
  Editor ..> Memento : creates / restores
  History o-- Memento : stores (opaque)
```

Roles: **Originator** (`Editor`) creates and restores mementos; **Memento** (opaque snapshot); **Caretaker** (`History`) stores mementos but never inspects them.

## Code

```java
public final class Editor {
    private String content = "";
    private int cursor = 0;
    private String style = "normal";

    public void type(String s) { content = content.substring(0, cursor) + s + content.substring(cursor); cursor += s.length(); }
    public void setStyle(String s) { style = s; }

    // Memento as a nested immutable record: only Editor can read its fields
    public static final class Memento {
        private final String content; private final int cursor; private final String style;
        private Memento(String c, int cur, String s) { content = c; cursor = cur; style = s; }
    }
    public Memento save() { return new Memento(content, cursor, style); }
    public void restore(Memento m) { content = m.content; cursor = m.cursor; style = m.style; }
    public String content() { return content; }
}

public final class History {
    private final Deque<Editor.Memento> stack = new ArrayDeque<>();
    private static final int MAX = 100;
    public void push(Editor.Memento m) { stack.push(m); if (stack.size() > MAX) stack.removeLast(); }  // bound memory
    public Optional<Editor.Memento> pop() { return Optional.ofNullable(stack.poll()); }
}

Editor editor = new Editor(); History history = new History();
history.push(editor.save()); editor.type("Hello");
history.push(editor.save()); editor.type(" World");
history.pop().ifPresent(editor::restore);     // back to "Hello"
```

## Memento vs Command for undo

- **Command** undo: store the *operation* and its inverse (cheap in memory, needs a correct inverse for every operation).
- **Memento** undo: store *state snapshots* (simple and robust; costly for large state — use incremental/diff snapshots or limit history).
- They combine well: a command saves a memento before executing and restores it on undo.

## When to use

- Undo/redo, checkpoints/rollback (games, wizards, configuration editors), transactional "try then revert" in memory, draft autosave.

**Costs:** memory for snapshots; deep-copy mutable parts; keep mementos immutable.

## Real-world

`java.io.Serializable` snapshots used for state persistence, Spring Web Flow snapshots, database savepoints (conceptually), browser history state, Git commits (a memento of the working tree).
