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

### Explanation
Both are Java frameworks for building LLM applications without hand-writing HTTP calls to each provider.

**Spring AI** (part of the Spring ecosystem)
- `ChatClient` fluent API with portable abstractions over many providers (OpenAI, Anthropic, Azure OpenAI, Amazon Bedrock, Google Vertex AI, Ollama…), configured with Spring Boot starters and properties.
- **Structured output** mapping to Java records/beans, **tool calling** with `@Tool` methods, **advisors** (interceptor-like components for RAG, chat memory, logging, safeguards).
- **VectorStore** abstraction (pgvector, Redis, OpenSearch, Pinecone, Qdrant, Milvus…), ETL pipeline for document ingestion, **embedding models**, chat memory repositories.
- **MCP** client and server support.
- Observability via Micrometer, testing utilities, auto-configuration: feels like any Spring Boot integration.

**LangChain4j**
- Java port inspired by LangChain (Python), framework-agnostic (works with Spring Boot, Quarkus, plain Java).
- **AI Services**: declare a Java interface with annotations (`@SystemMessage`, `@UserMessage`) and get an implementation backed by the LLM, very concise.
- Broad set of integrations (models, embedding stores, document loaders), RAG building blocks, tools, memory, agents.

**How to choose**
| | Spring AI | LangChain4j |
|---|---|---|
| Fit | Spring Boot shops wanting idiomatic Spring | Any Java stack, Quarkus support |
| Style | ChatClient + advisors, auto-configuration | Declarative AI Services interfaces |
| Ecosystem | Spring Boot, Micrometer, Spring Data style | Many integrations, mirrors LangChain concepts |
Both are evolving quickly; either is a reasonable choice. The bigger design decisions (prompt management, RAG quality, guardrails, evaluation, cost control) are the same.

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

### How to say it in the interview
"Both abstract LLM providers for Java. Spring AI is idiomatic Spring Boot: a ChatClient with advisors for RAG and memory, structured output to records, @Tool methods, a VectorStore abstraction, MCP support and Micrometer observability, all auto-configured. LangChain4j is framework-agnostic with declarative AI Services interfaces and many integrations. In a Spring Boot shop I'd pick Spring AI, but the important engineering work, prompts, retrieval quality, guardrails, evaluation and cost, is the same either way."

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

### Explanation
Calling an LLM API is a **slow, expensive, rate-limited, non-deterministic remote dependency**, so treat it like the riskiest downstream in your system.

**Checklist for a Spring Boot integration**
- **Secrets**: API keys from a secret manager, never in code or logs; separate keys per environment; rotate.
- **Timeouts**: connect and read timeouts; generations can take seconds to minutes, so set them per use case and stream long responses.
- **Retries**: only for retryable errors (429 rate limits respecting `Retry-After`, 5xx, timeouts), exponential backoff with jitter, limited attempts; never blindly retry requests that trigger side-effects.
- **Circuit breaker and fallback**: degrade gracefully (cached answer, simpler model, "try again later") when the provider is down; consider a **secondary provider/model** behind the same interface.
- **Concurrency limits / bulkheads**: cap in-flight LLM calls so they can't exhaust threads or blow through rate limits; queue background work.
- **Rate limiting per user/tenant** and **cost budgets** (tokens per day), alerts on spikes.
- **Input handling**: size limits, PII redaction if data must not leave your boundary, prompt injection defences.
- **Output handling**: structured outputs validated against schemas, retries on invalid JSON with error feedback, content filtering.
- **Abstraction**: a port interface (`SummaryGenerator`) with provider adapters (Spring AI / LangChain4j / SDK) so you can switch models; prompts versioned in the repo.
- **Observability**: tokens, cost, latency, errors, prompt version in metrics and traces; sanitised logging.
- **Testing**: mock the provider in unit tests, contract tests with recorded responses, evaluation suites for quality.
- **Compliance**: data processing agreements, residency, retention settings with the provider.

### Answer
- Separate thread pools/semaphores for AI calls; virtual threads fit well for many concurrent slow calls.
- Fallbacks: cached answer, simpler model, or graceful "try again" UI.
- Keep prompts in versioned templates (resources) and test them with evals.
- Data governance: what data may leave your boundary, retention settings with the provider.

### How to say it in the interview
"I treat the LLM as a slow, rate-limited, costly dependency: keys from a secret manager, explicit timeouts with streaming for long outputs, retries only on 429s, 5xx and timeouts with backoff, a circuit breaker with fallbacks or a secondary model, bulkheads, and per-tenant rate limits and token budgets. Inputs are size-limited and redacted, outputs schema-validated, the provider sits behind an interface with versioned prompts, and tokens, cost and latency are observable, with mocks and evaluation suites for testing."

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

### Explanation
A practical RAG service in Spring Boot with **Spring AI** and **PostgreSQL + pgvector**:

**1. Infrastructure**
- PostgreSQL with the `vector` extension; Spring AI's pgvector `VectorStore` starter (configurable dimensions, HNSW index, distance type).
- An embedding model and a chat model configured via properties (e.g. OpenAI/Bedrock/Ollama starters).

**2. Ingestion (an async job or event consumer)**
- Read documents (`DocumentReader`s for PDF, Markdown, JSON, Tika for office files) or rows from your database.
- Split with a `TokenTextSplitter` (or custom structure-aware splitter), attach metadata: `source`, `tenantId`, `docId`, `version`, `acl`.
- `vectorStore.add(documents)` embeds and stores them. Track document versions so updates delete old chunks first; trigger re-ingestion from change events.

**3. Query endpoint**
- `POST /api/ask {question}` authenticated; resolve the user's tenant and permissions.
- Retrieve with a `SearchRequest` (top-k, similarity threshold) and a **filter expression** on `tenantId` and access fields, so users only retrieve what they may see.
- Optionally rewrite the query, combine with keyword search, rerank.
- Build the prompt with the `ChatClient` and a RAG advisor (`QuestionAnswerAdvisor` / `RetrievalAugmentationAdvisor`) or manually: system instructions to answer only from context and cite `docId`s.
- Return the answer **with sources**; stream it with `Flux<String>` / SSE for better UX.

**4. Production concerns**
- Caching (answers for frequent questions, embeddings for repeated queries), rate limits and token budgets per tenant.
- Observability: log retrieved doc ids and scores, prompt version, tokens, latency.
- Evaluation set for retrieval recall and answer faithfulness, run in CI.
- Guardrails against prompt injection in ingested content.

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

### How to say it in the interview
"I'd use Spring AI with PostgreSQL and pgvector. An ingestion job reads documents, splits them, adds metadata like tenant, document id, version and ACLs, and stores embeddings through the VectorStore, re-ingesting on change events. The ask endpoint authenticates the user, retrieves top-k chunks with a filter on tenant and permissions, optionally reranks, builds a grounded prompt through the ChatClient requiring citations, and streams the answer with sources. Around it go caching, per-tenant limits, tracing of retrieved documents and tokens, and an evaluation suite in CI."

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

### Explanation
**Choosing a vector store**
| Option | When it fits |
|---|---|
| **pgvector** (PostgreSQL) | You already run Postgres; up to millions of vectors; want transactions, joins and SQL filters with your existing data |
| **OpenSearch/Elasticsearch k-NN** | You need hybrid (BM25 + vector) search and already run a search cluster |
| **Redis** | Low latency, smaller datasets, already in your stack |
| **Dedicated vector DBs** (Pinecone, Weaviate, Qdrant, Milvus) | Very large scale, advanced filtering/hybrid features, managed scaling |

**Design points**
- **Index type**: **HNSW** (high recall, fast queries, more memory, slower builds; tune `m`, `ef_construction`, `ef_search`) or **IVF** (faster builds, needs training/list tuning). Exact search is fine for small collections.
- **Distance metric** must match how the embedding model was trained (cosine for most text models; normalise vectors if using dot product).
- **Dimensions**: fixed per embedding model (e.g. 768/1,024/1,536); changing models means re-embedding everything into a new index (run both in parallel, switch, then delete).
- **Metadata and filtering**: tenant id, document id, version, ACLs, dates, stored alongside vectors; check that your store filters **before or during** ANN search efficiently (pre-filtering) rather than filtering a top-k afterwards and returning too few results.
- **Multi-tenancy**: a tenant column with filters, partitions, or separate collections for large tenants.
- **Updates and deletes**: upsert by chunk id; delete all chunks of a document on change; keep a source-of-truth mapping between documents and chunk ids.
- **Scaling**: memory for HNSW indexes, sharding/replicas, backups; monitor query latency and recall.
- **Consistency with source data**: drive ingestion from change events (outbox/CDC) so the index doesn't drift.

In Java, Spring AI's `VectorStore` and LangChain4j's `EmbeddingStore` abstract these; you can still use native SQL with pgvector (`ORDER BY embedding <=> :query LIMIT 5`).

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

### How to say it in the interview
"I'd start with pgvector if PostgreSQL is already there, OpenSearch if I need hybrid search, and a dedicated vector database for very large scale. I pick HNSW or IVF and tune for recall and latency, match the distance metric to the embedding model, store metadata for tenant, document and ACL filters and make sure filtering happens during the search, upsert and delete chunks by document, re-embed into a new index when changing models, and drive ingestion from change events so the index stays in sync."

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

### Explanation
LLMs generate text token by token; a long answer can take 10–30 seconds. **Streaming** sends tokens to the client as they're generated, so users see the answer start within a second (**time to first token**), which dramatically improves perceived performance.

**How it works end to end**
1. Your backend calls the provider with streaming enabled; the provider returns tokens as **server-sent events (SSE)** chunks.
2. Your Spring Boot service forwards them to the client:
   - **WebFlux/Spring AI**: `chatClient.prompt(...).stream().content()` returns `Flux<String>`; return it from a controller with `produces = MediaType.TEXT_EVENT_STREAM_VALUE`.
   - **Spring MVC**: `SseEmitter` or `ResponseBodyEmitter`, writing chunks from a callback (with virtual threads, blocking iteration is fine).
   - **WebSockets** when you need bidirectional communication (cancel, interactive agents).
3. The browser reads with `EventSource` or `fetch` + stream reader and appends tokens to the UI.

**Production details**
- **Proxies and gateways**: disable response buffering (NGINX `X-Accel-Buffering: no`), increase idle timeouts, keep HTTP/2 or keep-alive; some load balancers/CDNs need explicit configuration.
- **Cancellation**: when the client disconnects, cancel the upstream request to stop paying for tokens.
- **Errors mid-stream**: you've already sent a 200 status, so send an error event the client understands.
- **Structured output** is hard to stream: stream text for display, or stream then validate the full JSON at the end.
- **Post-processing and guardrails**: output moderation must work on partial text (buffer sentences) or run at the end, with the ability to retract.
- **Logging/metrics**: record time to first token, total time, tokens; assemble the full response for audit logs.
- **Backpressure**: Reactor handles slow clients; avoid unbounded buffering.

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

### How to say it in the interview
"Streaming forwards tokens as they're generated so users see output within a second. In Spring I return a Flux of strings as text/event-stream from WebFlux or Spring AI's stream API, or use SseEmitter in MVC, and the browser consumes it with EventSource or a fetch reader. In production I disable proxy buffering and extend timeouts, cancel the upstream call when the client disconnects, send error events mid-stream, handle guardrails on partial output, and measure time to first token."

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

### Explanation
Two separate problems: **providers rate-limit you**, and **you must rate-limit your users**.

**Provider limits**
- Providers enforce **requests per minute (RPM)** and **tokens per minute (TPM)** (input + output), per model and account tier; exceeding them returns **429**.
- Handle with: retries with exponential backoff and jitter respecting `Retry-After`; a **client-side limiter** (token bucket on estimated tokens) so you don't send requests that will be rejected; **queues** for non-interactive work to smooth bursts; spreading load across models/regions/deployments; and requesting higher quotas or provisioned throughput for steady high volume.
- Concurrency limits (bulkheads) so a spike doesn't exhaust threads waiting on the provider.

**Your users' limits**
- Per user and per tenant: requests per minute, **tokens per day**, maximum input size, maximum output tokens.
- Budgets enforced before calling the model (estimate tokens with a tokenizer), with clear errors (429 + remaining quota).
- Tiered plans: free users get a small model and low quotas; premium users more.
- Protect against abuse: bots generating huge prompts, loops in agent workflows (max steps per task).
- Implementation: Redis-backed token buckets (Bucket4j, gateway rate limiters), counters of consumed tokens per tenant updated from responses.

**Monitoring**: 429 rates from providers, queue wait times, tokens per tenant, budget exhaustion events, cost dashboards and alerts.

### Answer
- Estimate tokens before calling (tokenizer libraries) to reserve budget; reconcile with actual usage after.
- Prioritise interactive traffic over batch (separate queues).
- Surface remaining quota to clients; alert on spend anomalies.

### How to say it in the interview
"Providers limit requests and tokens per minute, so I retry 429s with backoff respecting Retry-After, add a client-side token-aware limiter and concurrency caps, queue non-interactive work and spread load across deployments or models. For my own users I enforce per-user and per-tenant request rates, token budgets and input and output size caps in Redis before calling the model, with tiered plans and agent step limits, and I monitor 429s, token usage and cost per tenant."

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

### Explanation
LLM cost = **input tokens × input price + output tokens × output price** (output is typically several times more expensive), per request, times volume. Optimising means fewer tokens, cheaper tokens, or fewer requests.

**Reduce tokens**
- **Trim prompts**: concise system prompts, remove redundant instructions and examples; keep few-shot examples minimal.
- **Retrieve less, better**: rerank and send the top 3–5 chunks instead of 20; smaller chunks; drop boilerplate from documents.
- **Manage conversation history**: summarise or truncate older turns instead of resending everything.
- **Limit output**: `max_tokens`, ask for concise formats (JSON fields, bullet points), avoid verbose explanations when not needed.

**Use cheaper tokens**
- **Model routing**: a small, fast model for simple tasks (classification, extraction, routing) and a large model only when needed; cascade (try small, escalate on low confidence).
- **Prompt caching** (supported by several providers): repeated long prefixes (system prompt, tool definitions, large documents) are billed at a fraction on subsequent calls. Put stable content first, variable content last.
- **Batch APIs** for offline workloads, typically at a significant discount.
- Fine-tuned or distilled smaller models for high-volume, narrow tasks; self-hosted open models when volume justifies operating them.

**Avoid requests**
- **Cache responses** (exact or semantic) for repeated questions.
- Don't call the LLM for things code can do (regex, rules, lookups).
- Debounce/aggregate requests (e.g. summarise a thread once, not per message).

**Measure**: tokens and cost per feature, per tenant, per request type; cost per successful outcome; budgets and alerts.

### Answer
- Summarise long conversation history instead of resending it.
- Structured outputs avoid verbose prose.
- Measure before and after; optimisation that drops quality is a regression.

### How to say it in the interview
"Cost is input plus output tokens times their prices, with output usually more expensive. I cut tokens with concise prompts, reranked and fewer retrieved chunks, summarised history and output caps; use cheaper tokens with model routing or cascades, provider prompt caching with stable prefixes first, batch APIs and smaller fine-tuned models for narrow tasks; and avoid calls entirely with exact or semantic caching and plain code where possible, while tracking cost per feature and tenant."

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

### Explanation
LLM calls are slow and expensive, and many requests repeat. Several caching layers apply:

1. **Exact-match response cache**: key = hash of (model, prompt version, parameters, normalised input, relevant context ids); value = response. Works well for deterministic tasks (temperature 0) with repeated inputs: classification of the same product, summaries of the same document, FAQ-like questions. Store in Redis with a TTL.
2. **Semantic cache**: embed the question and look for a previously answered question with very high similarity (e.g. cosine > 0.95); return its answer. Catches paraphrases ("reset password" vs "forgot my password"). Risky: similar-looking questions can need different answers ("cancel order 123" vs "cancel order 124"), so use high thresholds, restrict to safe question types, include tenant/user context in the key and evaluate false-hit rates.
3. **Embedding cache**: cache embeddings of documents and frequent queries; never re-embed unchanged content during re-ingestion (hash the chunk text).
4. **Retrieval cache**: cache retrieval results for popular queries for a short time.
5. **Provider prompt caching**: the provider caches processing of a repeated prompt **prefix** (system prompt, tools, long documents) and bills it at a reduced rate with lower latency; design prompts with stable content first.
6. **Precomputation**: generate summaries, tags or descriptions once at write time (when a document is uploaded) instead of at every read.

**Correctness rules**
- **Invalidate** when the underlying data, prompt version or model changes (include versions in the key).
- **Scope by tenant and permissions**: never return one user's answer (containing their data) to another.
- Don't cache personalised or time-sensitive answers without the relevant context in the key; set TTLs.
- Monitor hit rates, savings and wrong-hit reports.

### Answer
- Scope caches by tenant and permissions; personalised answers must not leak across users.
- Invalidate when source documents or prompt versions change (include versions in the key).
- Semantic caches need evaluation: false hits return wrong answers confidently.

### How to say it in the interview
"I cache at several layers: exact-match response caching keyed on model, prompt version, parameters and normalised input for deterministic tasks; semantic caching with a high similarity threshold for paraphrased FAQs, scoped to safe question types; embedding caching so unchanged content isn't re-embedded; and provider prompt caching by putting stable content first. Keys include tenant, permissions and versions so caches invalidate correctly and never leak data between users, and I track hit rates and wrong hits."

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

### Explanation
Not every AI task needs an immediate answer: summarising uploaded documents, classifying thousands of tickets, generating product descriptions, extracting data from invoices, nightly reports. Doing these **synchronously** inside HTTP requests causes timeouts, ties up threads for tens of seconds, and makes rate limits and failures visible to users.

**Asynchronous pattern**
1. **Accept and enqueue**: the API validates the request, stores a job record (`PENDING`), publishes a message to a queue (SQS, Kafka, RabbitMQ) and immediately returns **202 Accepted** with a job id.
2. **Workers** consume messages, call the LLM (with concurrency limits matched to provider rate limits), validate outputs, store results, update status to `COMPLETED` or `FAILED`.
3. **Delivering results**: the client polls `GET /jobs/{id}`, or receives a **webhook**, push notification, WebSocket/SSE event, or email.

**Reliability**
- **Idempotency**: the job id as the idempotency key; workers check status before processing so redeliveries don't double-charge tokens or duplicate side effects.
- **Retries with backoff** for 429/5xx; **dead-letter queue** after N attempts; distinguish permanent failures (invalid input, content policy refusal) from transient ones.
- **Rate-limit aware consumption**: control worker concurrency and use token-bucket throttling so you stay under provider TPM/RPM.
- **Priorities**: separate queues for interactive-ish vs bulk jobs.
- **Batch APIs** from providers for large offline workloads (cheaper, results within hours).
- **Progress and partial results** for long multi-step jobs; checkpoint so retries resume.
- **Observability**: queue depth, job latency, failure reasons, tokens and cost per job.

**Orchestration**: multi-step AI workflows (extract → validate → enrich → human review) fit workflow engines (Temporal, Step Functions) or a saga-style state machine.

### Answer
- Chunk big jobs into items with per-item status so failures retry individually.
- DLQ for items that keep failing (e.g. content filtered).
- Backpressure from provider limits → worker concurrency control.

### How to say it in the interview
"For tasks users don't need instantly, the API stores a pending job, enqueues it and returns 202 with a job id; workers call the LLM with concurrency matched to provider rate limits, validate results and update the job, and clients poll or get a webhook, push or SSE notification. Jobs are idempotent by id, transient errors are retried with backoff and dead-lettered after limits, permanent failures marked as such, bulk work uses batch APIs and separate queues, and multi-step flows use a workflow engine."

### Key points
- 202 + job pattern
- Queue + rate-limited workers
- Per-item idempotency and retries
- Batch APIs

### Mistakes
- Doing a 2-minute LLM pipeline inside a synchronous HTTP request.

### Follow-ups
- How do you show progress for a 10,000-document job?
