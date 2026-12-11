---
id: template-method
title: Template Method
summary: Fix an algorithm's skeleton in a base class and let subclasses fill in specific steps — data import pipelines, report generation, framework hooks.
---
**Category:** Behavioral · **Intent:** define the skeleton of an algorithm in an operation, deferring some steps to subclasses, so subclasses can redefine certain steps without changing the algorithm's structure.

## Problem

Importing data from CSV, Excel and a partner API follows the same steps — open source, read records, validate, transform, save, report — but reading and transforming differ. Copy-pasting the pipeline into three classes duplicates the flow and its bug fixes.

```mermaid
classDiagram
  class DataImporter {
    <<abstract>>
    +importData(Source s) ImportReport
    #readRecords(Source s)* List~RawRecord~
    #transform(RawRecord r)* Customer
    #validate(Customer c) boolean
    #afterImport(ImportReport r)
  }
  DataImporter <|-- CsvImporter
  DataImporter <|-- ExcelImporter
  DataImporter <|-- PartnerApiImporter
```

## Code

```java
public abstract class DataImporter {
    private final CustomerRepository repo;
    protected DataImporter(CustomerRepository repo) { this.repo = repo; }

    // Template method: final so subclasses can't change the order of steps
    public final ImportReport importData(Source source) {
        List<RawRecord> raw = readRecords(source);                 // abstract step
        ImportReport report = new ImportReport();
        for (RawRecord r : raw) {
            try {
                Customer c = transform(r);                         // abstract step
                if (!validate(c)) { report.rejected(r, "invalid"); continue; }   // hook with default
                repo.upsert(c);
                report.imported();
            } catch (RuntimeException e) {
                report.rejected(r, e.getMessage());
            }
        }
        afterImport(report);                                       // optional hook
        return report;
    }

    protected abstract List<RawRecord> readRecords(Source source);
    protected abstract Customer transform(RawRecord record);
    protected boolean validate(Customer c) { return c.email() != null && c.email().contains("@"); }   // default hook
    protected void afterImport(ImportReport report) { }                                              // no-op hook
}

public final class CsvImporter extends DataImporter {
    public CsvImporter(CustomerRepository repo) { super(repo); }
    protected List<RawRecord> readRecords(Source s) { return CsvParser.parse(s.inputStream()); }
    protected Customer transform(RawRecord r) { return new Customer(r.get(0), r.get(1), r.get(2)); }
}

public final class PartnerApiImporter extends DataImporter {
    private final PartnerClient client;
    public PartnerApiImporter(CustomerRepository repo, PartnerClient client) { super(repo); this.client = client; }
    protected List<RawRecord> readRecords(Source s) { return client.fetchAll(s.partnerId()); }
    protected Customer transform(RawRecord r) { return new Customer(r.get("id"), r.get("full_name"), r.get("mail")); }
    @Override protected void afterImport(ImportReport rep) { client.ack(rep.importedCount()); }
}
```

**Abstract steps** must be implemented; **hooks** have defaults subclasses may override. Mark the template method `final`.

## Template Method vs Strategy

| Template Method | Strategy |
|---|---|
| Inheritance: subclass fills steps | Composition: inject an algorithm object |
| Skeleton fixed in base class | Whole algorithm swappable |
| Chosen at compile time (which subclass) | Chosen at runtime |
| Good for frameworks with hooks | Good for interchangeable business rules |

Modern Java often prefers composition: pass the varying steps as functional interfaces (`Function<RawRecord, Customer>`) — "template with callbacks", exactly how `JdbcTemplate` works with `RowMapper`.

## When to use

- Several classes share an algorithm structure but differ in some steps.
- Frameworks: give users controlled extension points (hooks) while keeping control of the flow ("Hollywood principle: don't call us, we'll call you").

## Real-world

`AbstractList`/`AbstractMap` (implement `get`/`size`, inherit the rest), `HttpServlet.service()` dispatching to `doGet`/`doPost`, `InputStream.read(byte[])` built on `read()`, Spring `JdbcTemplate`/`RestTemplate`/`TransactionTemplate` (callbacks), `AbstractRoutingDataSource`, JUnit lifecycle (`@BeforeEach` hooks), Spring Batch `ItemReader/Processor/Writer` steps.
