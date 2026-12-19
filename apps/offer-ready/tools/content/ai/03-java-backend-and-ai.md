title: Java Backend and AI
blurb: Spring AI and LangChain4j, building RAG services, streaming, rate limits, cost, caching and async AI processing.
group: Java + AI

## Spring AI vs LangChain4j
id: spring-ai
level: Medium
time: 7
tags: spring ai, langchain4j, chatclient, vectorstore, java ai
compile: no
related: building-rag-spring, function-calling

### Quick
**Spring AI** brings Spring idioms to AI: a portable `ChatClient` over many providers, `EmbeddingModel`, `VectorStore` abstractions (pgvector, Redis, OpenSearch…), advisors (memory, RAG), tool calling, structured output conversion and Micrometer observability, all with Boot auto-configuration. **LangChain4j** is a framework-agnostic Java library with rich RAG and agent building blocks (AI Services interfaces, document loaders, splitters) that also integrates with Spring Boot and Quarkus.

### Answer
```java
@RestController
class SupportController {
    private final ChatClient chat;
    SupportController(ChatClient.Builder builder, VectorStore store) {
        this.chat = builder
            .defaultSystem("You answer questions about our product using only the provided context. Cite sources.")
            .defaultAdvisors(QuestionAnswerAdvisor.builder(store).build())   // retrieval-augmented
            .build();
    }
    @GetMapping("/api/support/ask")
    String ask(@RequestParam String q) { return chat.prompt().user(q).call().content(); }
}
```
- Choose Spring AI when the stack is Spring Boot and you value consistency with the ecosystem; LangChain4j when you want its higher-level abstractions or non-Spring runtimes. Both evolve quickly: check current APIs.

### Key points
- Provider-portable abstractions
- Vector store and advisor concepts
- Integration with Boot and observability

### Mistakes
- Coupling business logic to one provider's SDK types everywhere.

### Follow-ups
- How would you switch providers per tenant? (Multiple `ChatClient` beans chosen by a router.)

## Integrating LLM APIs into Spring Boot safely
id: llm-api-integration
level: Medium
time: 8
tags: llm integration, timeouts, retries, circuit breaker, structured output, spring boot
related: timeouts, circuit-breaker, ai-rate-limiting

### Quick
Treat the LLM like any remote dependency: timeouts (they can be slow), retries with backoff on 429/5xx only, circuit breakers and fallbacks, bulkheads so AI calls can't starve other traffic, structured outputs validated before use, secrets in a vault, and full observability (tokens, latency, cost).

### Answer
- Separate thread pools/semaphores for AI calls; virtual threads fit well for many concurrent slow calls.
- Fallbacks: cached answer, simpler model, or graceful "try again" UI.
- Keep prompts in versioned templates (resources) and test them with evals.
- Data governance: what data may leave your boundary, retention settings with the provider.

### Key points
- Remote-dependency resilience applies
- Isolation from core traffic
- Validated structured outputs
- Governance

### Mistakes
- Default HTTP client timeouts leading to piled-up threads during provider slowness.

### Follow-ups
- What do you do when the provider returns 429 rate limits at peak? ([[ai-rate-limiting]])

## Building a RAG service in Java
id: building-rag-spring
level: Hard
time: 12
tags: rag, spring boot, pgvector, ingestion, retrieval, java
compile: no
related: rag-architecture, vector-db-integration, chunking-strategies

### Quick
Two flows: an **ingestion pipeline** (consume document events → extract text → chunk → embed in batches → upsert into pgvector with metadata and ACLs; delete on removal) and a **query API** (authenticate → retrieve with tenant/ACL filters → rerank → prompt with citations → stream answer → log trace and feedback). Run ingestion asynchronously and idempotently.

### Answer
```java
@Service
class Ingestion {
    private final VectorStore store;
    Ingestion(VectorStore store) { this.store = store; }

    @KafkaListener(topics = "documents.changed")
    void onChange(DocumentChanged e) {
        store.delete(List.of("doc:" + e.documentId()));                       // simplest correct update: replace all chunks
        List<Document> chunks = new TokenTextSplitter().apply(List.of(
            new Document(e.text(), Map.of("docId", e.documentId(), "tenant", e.tenantId(), "acl", e.allowedGroups()))));
        store.add(chunks);                                                     // embeds in batches via the EmbeddingModel
    }
}
// Query side: SearchRequest.builder().query(q).topK(20)
//     .filterExpression("tenant == '" + tenant + "'").build()  → rerank → prompt
```
- Batch embeddings to reduce cost; retry transient failures; record embedding model version in metadata.
- Index IDs derived from (document, chunk number) make upserts idempotent.

### Key points
- Async, idempotent ingestion
- Metadata/ACL filters at query time
- Streaming answers with citations
- Embedding model versioning

### Mistakes
- Building filter expressions by concatenating untrusted input (filter injection); use the builder API with typed values.

### Follow-ups
- How do you re-embed 10M chunks after changing the embedding model without downtime? (Dual index, backfill, switch reads, delete old.)

## Vector database integration
id: vector-db-integration
level: Medium
time: 6
tags: pgvector, vector database, hnsw, index, postgres
related: embeddings, building-rag-spring

### Quick
With PostgreSQL + **pgvector**: a `vector(n)` column, an HNSW (or IVFFlat) index with the right distance operator (`vector_cosine_ops`), metadata columns with B-tree/GIN indexes for filters, and queries like `ORDER BY embedding <=> :q LIMIT 20`. Dedicated vector DBs add scale features (sharding, multi-tenancy at huge volume) at operational cost.

### Answer
```sql
CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE chunks (
  id        TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  doc_id    TEXT NOT NULL,
  content   TEXT NOT NULL,
  embedding VECTOR(1536) NOT NULL
);
CREATE INDEX ON chunks USING hnsw (embedding vector_cosine_ops);
CREATE INDEX ON chunks (tenant_id, doc_id);
SELECT id, content FROM chunks WHERE tenant_id = $1 ORDER BY embedding <=> $2 LIMIT 20;
```
- Filtered ANN can reduce recall (index scans then filters); use partial indexes per large tenant or iterative scans in newer pgvector versions.

### Key points
- Schema, index type, distance operator
- Filters and recall interaction
- When to move to a dedicated vector DB

### Mistakes
- Mismatched dimensions or distance metric between model and index.

### Follow-ups
- How do you keep vectors in sync with the source of truth? (Same transaction or outbox events.)

## Streaming AI responses
id: streaming-ai-responses
level: Medium
time: 5
tags: streaming, sse, server sent events, webflux, flux, time to first token
compile: no
related: llm-basics, llm-api-integration

### Quick
Stream tokens to the client as they're generated (Server-Sent Events or WebSockets) to cut perceived latency from seconds to the time-to-first-token. In Spring: return `Flux<String>` with `text/event-stream` (WebFlux or MVC with reactive return types) or `SseEmitter`.

### Answer
```java
@GetMapping(value = "/api/chat/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
Flux<String> stream(@RequestParam String q) {
    return chatClient.prompt().user(q).stream().content();
}
```
- Handle client disconnects (cancel the upstream call to stop paying for tokens).
- Proxies and load balancers must not buffer SSE (disable buffering, set timeouts).
- Validate/guardrail streaming output incrementally or post-hoc with the ability to retract.

### Key points
- SSE/WebSocket streaming
- Cancellation on disconnect
- Proxy buffering pitfalls

### Mistakes
- Gateways buffering the whole response, defeating streaming.

### Follow-ups
- How do you apply content filtering to a streamed answer?

## Rate limiting AI APIs and token cost optimisation
id: ai-rate-limiting
level: Medium
time: 7
tags: rate limiting, tokens, cost optimization, model routing, quotas
related: token-cost-optimization, rate-limiting, hld-rate-limiter

### Quick
Providers limit requests and tokens per minute; your users need quotas too. Enforce per-tenant token budgets (token bucket weighted by estimated tokens), queue or shed excess, retry 429s with backoff honouring `Retry-After`, and spread load across deployments/regions or providers.

### Answer
- Estimate tokens before calling (tokenizer libraries) to reserve budget; reconcile with actual usage after.
- Prioritise interactive traffic over batch (separate queues).
- Surface remaining quota to clients; alert on spend anomalies.

### Key points
- Provider limits vs your quotas
- Token-weighted rate limiting
- Backoff, prioritisation, multi-deployment spread

### Mistakes
- Counting requests instead of tokens.

### Follow-ups
- How do you prevent one tenant from exhausting the shared provider quota? (Per-tenant buckets + fair queuing.)

## Token cost optimisation
id: token-cost-optimization
level: Medium
time: 6
tags: cost optimization, tokens, model routing, prompt caching, batching
related: ai-rate-limiting, ai-caching

### Quick
Cost = tokens × price, so: use the smallest model that passes your evals (route easy requests to cheaper models), trim prompts and retrieved context, cap output tokens, use provider **prompt caching** for long stable prefixes, cache full responses where safe, batch offline work through batch APIs, and measure cost per feature and tenant.

### Answer
- Summarise long conversation history instead of resending it.
- Structured outputs avoid verbose prose.
- Measure before and after; optimisation that drops quality is a regression.

### Key points
- Model routing
- Context trimming and output caps
- Prompt caching and batch APIs
- Cost attribution

### Mistakes
- Sending entire documents when three relevant chunks would do.

### Follow-ups
- Design a router that picks a model per request. (Classifier or rules on task type/length, fallback to larger model on low confidence.)

## Caching AI responses
id: ai-caching
level: Medium
time: 5
tags: ai caching, semantic cache, prompt caching, embeddings cache
related: token-cost-optimization, caching-strategies

### Quick
Layers: **exact-match cache** (hash of model + prompt + parameters → response) for repeated requests, **semantic cache** (embed the query, reuse an answer for a sufficiently similar past query: risky, needs thresholds and scoping), **embedding cache** (don't re-embed unchanged text), and provider-side **prompt caching** for shared prefixes.

### Answer
- Scope caches by tenant and permissions; personalised answers must not leak across users.
- Invalidate when source documents or prompt versions change (include versions in the key).
- Semantic caches need evaluation: false hits return wrong answers confidently.

### Key points
- Exact, semantic, embedding, provider caches
- Tenant/permission scoping
- Versioned keys for invalidation

### Mistakes
- A global semantic cache serving one customer's answer to another.

### Follow-ups
- What similarity threshold would you use, and how would you tune it?

## Asynchronous AI processing
id: async-ai-processing
level: Medium
time: 6
tags: async processing, queues, batch, jobs, kafka, webhooks
related: hld-message-queues, idempotency, ai-rate-limiting

### Quick
Long or bulk AI tasks (document summarisation, classification of millions of records, report generation) should run asynchronously: API accepts a job (202 + job ID), work goes through a queue to workers that respect provider rate limits, results are stored and the client is notified (webhook, polling, push). Make jobs idempotent and resumable, and use provider batch APIs for cheaper offline processing.

### Answer
- Chunk big jobs into items with per-item status so failures retry individually.
- DLQ for items that keep failing (e.g. content filtered).
- Backpressure from provider limits → worker concurrency control.

### Key points
- 202 + job pattern
- Queue + rate-limited workers
- Per-item idempotency and retries
- Batch APIs

### Mistakes
- Doing a 2-minute LLM pipeline inside a synchronous HTTP request.

### Follow-ups
- How do you show progress for a 10,000-document job?
