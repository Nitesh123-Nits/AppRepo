---
id: interpreter
title: Interpreter
summary: Represent a simple grammar as classes and evaluate sentences of that language — rule engines, filters, expression evaluators.
---
**Category:** Behavioral · **Intent:** given a language, define a representation for its grammar along with an interpreter that uses the representation to interpret sentences in the language.

## Problem

Business users configure discount rules like `cartTotal > 1000 AND (category == "electronics" OR isPrime)`. Hard-coding every combination is impossible; you need to parse and evaluate expressions at runtime.

```mermaid
classDiagram
  class Expr {
    <<interface>>
    +evaluate(Context ctx) boolean
  }
  Expr <|.. GreaterThan
  Expr <|.. Equals
  Expr <|.. And
  Expr <|.. Or
  Expr <|.. Not
  And o-- Expr : left, right
  Or o-- Expr : left, right
  Not o-- Expr
```

Each grammar rule becomes a class; a sentence is an **abstract syntax tree (AST)** of these objects (a Composite); evaluation is a recursive call.

## Code

```java
public interface Expr { boolean evaluate(Map<String, Object> ctx); }

public record GreaterThan(String field, double value) implements Expr {
    public boolean evaluate(Map<String, Object> ctx) { return ((Number) ctx.get(field)).doubleValue() > value; }
}
public record Equals(String field, Object value) implements Expr {
    public boolean evaluate(Map<String, Object> ctx) { return Objects.equals(ctx.get(field), value); }
}
public record IsTrue(String field) implements Expr {
    public boolean evaluate(Map<String, Object> ctx) { return Boolean.TRUE.equals(ctx.get(field)); }
}
public record And(Expr left, Expr right) implements Expr {
    public boolean evaluate(Map<String, Object> ctx) { return left.evaluate(ctx) && right.evaluate(ctx); }
}
public record Or(Expr left, Expr right) implements Expr {
    public boolean evaluate(Map<String, Object> ctx) { return left.evaluate(ctx) || right.evaluate(ctx); }
}
public record Not(Expr inner) implements Expr {
    public boolean evaluate(Map<String, Object> ctx) { return !inner.evaluate(ctx); }
}

// AST for: cartTotal > 1000 AND (category == "electronics" OR isPrime)
Expr rule = new And(new GreaterThan("cartTotal", 1000),
                    new Or(new Equals("category", "electronics"), new IsTrue("isPrime")));

boolean eligible = rule.evaluate(Map.of("cartTotal", 1500.0, "category", "books", "isPrime", true));   // true
```

A small recursive-descent **parser** turns the string into this AST (tokenise → parse `or` → `and` → `not` → `comparison` by precedence).

## When to use

- A **simple** language with a stable grammar that must be evaluated often: rule/filter expressions, search query syntax, feature-flag targeting rules, simple calculators, permission policies.

**Avoid** for complex grammars — use a parser generator (ANTLR) or an existing expression language (Spring SpEL, MVEL, CEL, JSONLogic) rather than hand-rolling.

## Related

- The AST is a **Composite**; operations over it (pretty-print, optimise, type-check) are often implemented with **Visitor**.
- Specification pattern (DDD) is an interpreter-like composition of business predicates — see [[modern-patterns]].

## Real-world

Spring Expression Language (`@Value("#{…}")`, `@PreAuthorize("hasRole('ADMIN')")`), `java.util.regex.Pattern` (compiles a regex into an internal node tree), SQL engines, JSONPath, cron expression parsers.
