# Order Service

Takes orders, reserves stock and publishes events. Built with **Spring Boot 3** and *Kafka*. See [running it](#running-it) or the [Spring docs](https://spring.io/projects/spring-boot).

> [!NOTE]
> This sample shows what the README viewer can do. Edit it, or save it as PDF or Word. ✅

## How it works

```mermaid
flowchart LR
  A[Client] --> B[Order API]
  B --> C[(MySQL)]
  B --> D{{Kafka}}
  D --> E[Inventory]
  D --> F[Payments]
```

1. The API validates the request.
2. It saves the order and an outbox row in one transaction:
   - a duplicate `Idempotency-Key` returns the first result
   - a failed publish is retried
3. Consumers react to `order.created`.

## Endpoints

| Method | Path | What it does | Status |
| :-- | :-- | :-- | --: |
| `POST` | `/orders` | Creates an order | 201 |
| `GET` | `/orders/{id}` | Returns one order | 200 |
| `DELETE` | `/orders/{id}` | Cancels it, if it hasn't shipped | 204 |

## Running it

```java
@PostMapping("/orders")
public ResponseEntity<OrderView> create(@RequestHeader("Idempotency-Key") UUID key,
                                        @Valid @RequestBody CreateOrder body) {
    Order order = service.place(key, body); // safe to retry
    return ResponseEntity.created(URI.create("/orders/" + order.id())).body(OrderView.of(order));
}
```

```text
order-service/
├── api/          controllers and DTOs
├── domain/       orders, rules
└── infra/        Kafka, JPA, outbox
```

### To do

- [x] Outbox table
- [x] Idempotent create
- [ ] Dead letter topic

हिन्दी में भी लिख सकते हैं: यह सेवा ऑर्डर लेती है।

---

Prices are in ₹. Latency is ≤ 120 ms at the 99th percentile[^1].

[^1]: Measured on two pods with 200 requests per second.
