---
id: stock-exchange
title: Design a Stock Exchange / Trading Platform (NSE / Zerodha order flow)
level: Hard
companies: Goldman Sachs, Morgan Stanley, Zerodha, Coinbase, Robinhood, Jane Street, Tower Research, Microsoft
summary: Low-latency order matching with a deterministic sequencer, order books, market data distribution and risk checks.
---
## 1. Requirements

**Functional**
- Place, modify and cancel limit and market orders for symbols.
- Match buy and sell orders with **price-time priority**; report executions (fills) to traders.
- Publish market data: order book depth, trades, candlesticks.
- Pre-trade risk checks (funds/margin, position limits).

**Non-functional**
- **Latency:** matching in microseconds to low milliseconds; predictable tail latency.
- **Determinism & fairness:** same input sequence → same results; strict ordering.
- **Correctness & durability:** no lost or duplicated orders/trades; full audit trail.
- Availability during market hours with fast failover.

## 2. High-level design

```mermaid
flowchart TB
  T[Traders / brokers] --> GW[Order gateway: auth, validation, rate limits]
  GW --> RISK[Risk manager: funds, limits]
  RISK --> SEQ[Sequencer: assigns global sequence, writes journal]
  SEQ --> J[(Replicated event journal)]
  SEQ --> ME[Matching engine: in-memory order books per symbol]
  ME --> SEQ2[Output sequencer]
  SEQ2 --> EXR[Execution reports → gateway → traders]
  SEQ2 --> MD[Market data publisher: multicast / WebSocket]
  SEQ2 --> RPT[Reporting, clearing, settlement: async]
  STANDBY[Hot standby matching engine replays journal] -.-> J
```

The critical path (gateway → risk → sequencer → matching engine) is kept **in memory, single-threaded per symbol/shard, without locks**; everything else (reporting, clearing, analytics) consumes the output stream asynchronously.

## 3. Order book and matching

Per symbol, two sides:
- **Bids** (buy): sorted by price descending, then time.
- **Asks** (sell): sorted by price ascending, then time.

Each price level holds a FIFO queue of orders. Matching: an incoming buy at ₹101 matches the lowest asks ≤ ₹101, oldest first, until filled or no more matching asks; the remainder rests on the book (limit) or is cancelled (IOC/market).

```java
final class OrderBook {
    private final NavigableMap<Long, Deque<Order>> bids = new TreeMap<>(Comparator.reverseOrder());
    private final NavigableMap<Long, Deque<Order>> asks = new TreeMap<>();
    private final Map<Long, Order> byId = new HashMap<>();     // O(1) cancel lookup

    List<Trade> submit(Order in) {
        List<Trade> trades = new ArrayList<>();
        NavigableMap<Long, Deque<Order>> opposite = in.side() == Side.BUY ? asks : bids;
        while (in.remaining() > 0 && !opposite.isEmpty()) {
            Map.Entry<Long, Deque<Order>> best = opposite.firstEntry();
            boolean crosses = in.side() == Side.BUY ? best.getKey() <= in.price() : best.getKey() >= in.price();
            if (!crosses) break;
            Deque<Order> level = best.getValue();
            Order resting = level.peekFirst();
            long qty = Math.min(in.remaining(), resting.remaining());
            trades.add(new Trade(in.id(), resting.id(), best.getKey(), qty));   // trade at resting price
            in.fill(qty); resting.fill(qty);
            if (resting.remaining() == 0) { level.pollFirst(); byId.remove(resting.id()); }
            if (level.isEmpty()) opposite.pollFirstEntry();
        }
        if (in.remaining() > 0 && in.type() == OrderType.LIMIT) {
            (in.side() == Side.BUY ? bids : asks).computeIfAbsent(in.price(), p -> new ArrayDeque<>()).addLast(in);
            byId.put(in.id(), in);
        }
        return trades;
    }
}
```

Prices are integers (ticks/paise), never doubles. Production engines use preallocated arrays/object pools to avoid GC pauses (LMAX Disruptor-style ring buffers).

## 4. Sequencer and determinism

- Every inbound event (new/cancel/modify) gets a **monotonic sequence number** and is persisted to a **replicated journal** before (or in parallel with) matching.
- The matching engine is a **deterministic state machine**: replaying the journal reproduces the exact same book and trades → used for recovery, hot standby, and audits.
- Hot standby consumes the same sequenced stream; on primary failure it takes over within milliseconds (leader election with fencing).

## 5. Market data

- Output events (trades, book updates) are sequenced and published via UDP multicast inside co-location, and via WebSocket/streaming APIs (with snapshots + incremental updates and sequence numbers so clients detect gaps) for retail apps.
- Candlesticks (OHLC) computed by stream processing from trades.

## 6. Risk checks

Before sequencing: available funds/margin, position limits, fat-finger price bands, rate limits per client. Keep balances in memory within the risk component for speed, updated from execution reports.

## 7. Scaling

- **Shard by symbol:** each matching engine handles a set of symbols on a dedicated core; no cross-symbol coordination needed.
- Brokers (Zerodha-like) sit in front: they manage client accounts, risk and order routing to the exchange — their scale problem is millions of clients and market-data fan-out, not matching.

> [!INTERVIEW] Emphasise **single-threaded in-memory matching per symbol, price-time priority with sorted price levels + FIFO queues, a sequencer + journal for determinism and recovery, async downstream processing, and market data with sequence numbers.**
