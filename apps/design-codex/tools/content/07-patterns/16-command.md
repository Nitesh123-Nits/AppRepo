---
id: command
title: Command
summary: Encapsulate a request as an object so it can be queued, logged, retried, scheduled or undone — text editor undo/redo and job queues.
---
**Category:** Behavioral · **Intent:** encapsulate a request as an object, thereby letting you parameterise clients with different requests, queue or log requests, and support undoable operations.

## Problem

A text editor has toolbar buttons, keyboard shortcuts and menu items that all trigger the same operations (insert, delete, bold), plus **undo/redo**. If each UI element calls editor methods directly, there's no record of what happened and no way to reverse it.

```mermaid
classDiagram
  class Command {
    <<interface>>
    +execute()
    +undo()
  }
  Command <|.. InsertTextCommand
  Command <|.. DeleteTextCommand
  class CommandManager {
    -Deque~Command~ undoStack
    -Deque~Command~ redoStack
    +run(Command c)
    +undo()
    +redo()
  }
  CommandManager o-- Command
  InsertTextCommand --> Document : receiver
  DeleteTextCommand --> Document : receiver
```

Roles: **Command** (interface), **ConcreteCommand** (binds a receiver + parameters), **Receiver** (does the work: `Document`), **Invoker** (triggers commands: `CommandManager`, buttons), **Client** (creates commands).

## Code — undo/redo

```java
public interface Command { void execute(); void undo(); }

public final class Document {
    private final StringBuilder text = new StringBuilder();
    void insert(int pos, String s) { text.insert(pos, s); }
    String delete(int pos, int len) { String removed = text.substring(pos, pos + len); text.delete(pos, pos + len); return removed; }
    public String text() { return text.toString(); }
}

public final class InsertTextCommand implements Command {
    private final Document doc; private final int pos; private final String s;
    public InsertTextCommand(Document d, int pos, String s) { this.doc = d; this.pos = pos; this.s = s; }
    public void execute() { doc.insert(pos, s); }
    public void undo()    { doc.delete(pos, s.length()); }
}

public final class DeleteTextCommand implements Command {
    private final Document doc; private final int pos, len; private String removed;   // state needed for undo
    public DeleteTextCommand(Document d, int pos, int len) { this.doc = d; this.pos = pos; this.len = len; }
    public void execute() { removed = doc.delete(pos, len); }
    public void undo()    { doc.insert(pos, removed); }
}

public final class CommandManager {
    private final Deque<Command> undo = new ArrayDeque<>(), redo = new ArrayDeque<>();
    public void run(Command c) { c.execute(); undo.push(c); redo.clear(); }   // new action invalidates redo history
    public void undo() { if (!undo.isEmpty()) { Command c = undo.pop(); c.undo(); redo.push(c); } }
    public void redo() { if (!redo.isEmpty()) { Command c = redo.pop(); c.execute(); undo.push(c); } }
}

Document doc = new Document(); CommandManager mgr = new CommandManager();
mgr.run(new InsertTextCommand(doc, 0, "Hello"));
mgr.run(new InsertTextCommand(doc, 5, " World"));
mgr.undo();   // "Hello"
mgr.redo();   // "Hello World"
```

## Other uses

- **Job queues / task scheduling:** a `Runnable`/`Callable` is a command; executors are invokers.
- **Transactional/retryable operations:** persist commands, replay on failure (event sourcing stores the resulting events; CQRS "commands" are named after this pattern).
- **Macros:** a `CompositeCommand` executes a list of commands (undo in reverse).
- **Remote control / smart home:** buttons bound to commands at runtime.

## When to use

- Decouple the object that invokes an operation from the one that performs it.
- Need undo/redo, history, auditing, queuing, scheduling, or retries of operations.

**Costs:** many small classes (lambdas help for simple commands without undo).

## Command vs Strategy

Command encapsulates **what to do** (an action with its receiver and arguments, often stored, queued, undone). Strategy encapsulates **how to do** a specific task inside a context, swapped as an algorithm.

## Real-world

`Runnable`/`Callable` + `ExecutorService`, Swing `Action`, Spring Batch steps, `java.util.Timer` tasks, CLI frameworks (picocli commands), Axon/CQRS command handlers.
