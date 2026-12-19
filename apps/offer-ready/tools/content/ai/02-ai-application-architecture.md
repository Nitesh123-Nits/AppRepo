title: AI Application Architecture
blurb: RAG pipelines, retrieval quality, agents and tool calling, MCP, guardrails, AI security and observability.
group: Architecture

## RAG architecture end to end
id: rag-architecture
level: Hard
time: 12
tags: rag, retrieval augmented generation, chunking, embeddings, vector search, reranking
related: chunking-strategies, hybrid-search, reranking, building-rag-spring

### Quick
**Indexing**: load documents → clean → chunk → embed → store vectors + metadata (source, tenant, ACL, timestamps). **Query**: rewrite/understand the query → retrieve (vector or hybrid) with metadata filters → rerank → assemble a prompt with the top chunks and instructions → generate with citations → validate/guardrails → log for evaluation.

### Answer
```mermaid
flowchart LR
    D[Documents] --> L[Loaders + cleaning] --> C[Chunker] --> E[Embedding model] --> V[(Vector store + metadata)]
    Q[User question] --> QR[Query rewrite] --> R[Retriever: vector + keyword] --> V
    R --> RR[Reranker] --> P[Prompt assembly] --> LLM[LLM] --> G[Guardrails + citations] --> A[Answer]
```
- Keep the index fresh: incremental re-indexing on document change events; delete vectors when documents are removed.
- Enforce permissions at retrieval time (filter by user's ACLs), not after generation.
- Budget the context window: fewer, better chunks beat many mediocre ones.

### Key points
- Indexing pipeline and query pipeline
- Metadata and ACL filtering
- Reranking and context budgeting
- Freshness and deletion

### Mistakes
- Indexing without document permissions, leaking restricted content through answers.

### Follow-ups
- Answers are wrong even though the right document exists: how do you debug? (Check retrieval recall first, then chunking, then prompt.)

## Chunking strategies
id: chunking-strategies
level: Medium
time: 6
tags: chunking, overlap, semantic chunking, document structure
related: rag-architecture, embeddings

### Quick
Split documents into chunks small enough to be specific but large enough to be self-contained: typically 200–800 tokens with 10–20% overlap, respecting structure (headings, paragraphs, code blocks, table rows). Attach metadata (title, section path, source URL) and consider "parent document" retrieval: match small chunks, send the larger parent section to the LLM.

### Answer
- Structure-aware chunking (Markdown headings, HTML sections) beats fixed-size splits.
- Code and tables need special handling (don't split mid-function; keep headers with rows).
- Tune chunk size with retrieval evals, not intuition.

### Key points
- Size/overlap trade-off
- Structure-aware splitting
- Metadata and parent-document retrieval

### Mistakes
- Splitting mid-sentence and losing the subject of the chunk.

### Follow-ups
- How would you chunk API reference documentation vs long policy PDFs?

## Hybrid search and retrieval strategies
id: hybrid-search
level: Medium
time: 6
tags: hybrid search, bm25, vector search, reciprocal rank fusion, query rewriting
related: embeddings, reranking, rag-architecture

### Quick
Combine **keyword search** (BM25: great for exact terms, IDs, error codes, names) with **vector search** (meaning, paraphrases) and merge results with reciprocal rank fusion or weighted scores. Add query rewriting (expand acronyms, generate sub-questions, HyDE) and metadata filters.

### Answer
- Elasticsearch/OpenSearch and PostgreSQL (tsvector + pgvector) can do both in one system.
- Multi-query retrieval improves recall for complex questions.
- Measure recall@k on an eval set to justify each step's latency.

### Key points
- Lexical + semantic complement each other
- Fusion methods
- Query rewriting techniques

### Mistakes
- Pure vector search for queries like "error ERR_4021 in payments".

### Follow-ups
- What is reciprocal rank fusion? (Sum of 1/(k + rank) across result lists.)

## Reranking
id: reranking
level: Medium
time: 4
tags: reranking, cross encoder, precision, retrieval
related: hybrid-search, rag-architecture

### Quick
Retrieve broadly (top 50–100 by fast search), then **rerank** with a cross-encoder or LLM that scores each (query, chunk) pair jointly for relevance, and keep the top 3–8. Improves precision a lot at the cost of extra latency.

### Answer
- Hosted rerankers or open-source cross-encoders; batch scoring for speed.
- Cache reranks for repeated queries; skip reranking when the first-stage confidence is high.

### Key points
- Two-stage retrieval
- Cross-encoder relevance scoring
- Latency vs precision

### Mistakes
- Sending 30 unranked chunks to the LLM instead of reranking down to the best few.

### Follow-ups
- How do you decide `k` for retrieval and for reranking? (Evals measuring recall and answer quality vs latency.)

## AI agents, tool calling and agentic workflows
id: ai-agents
level: Hard
time: 10
tags: agents, tool calling, function calling, agentic workflows, planning, loops
related: function-calling, mcp-fundamentals, guardrails-prompt-injection

### Quick
An agent is an LLM in a loop: it decides which **tool** to call (search, database query, API), receives the result, and continues until it can answer or finish a task. Prefer **workflows** (fixed, code-defined steps with LLM calls inside) when the path is known; use agents when steps can't be predetermined. Constrain tools, set step/time/cost budgets, and keep humans in the loop for consequential actions.

### Answer
- Patterns: prompt chaining, routing (classify then dispatch), parallelisation, orchestrator-workers, evaluator-optimiser loops.
- Tools need clear names, descriptions, strict schemas, idempotency and least-privilege credentials.
- Persist agent state for long tasks; make actions auditable and reversible where possible.
- Failure modes: loops, wrong tool choice, prompt injection via tool results, runaway cost.

### Key points
- Agent loop vs predefined workflow
- Common orchestration patterns
- Tool design and permissions
- Budgets, audit, human approval

### Mistakes
- Giving an agent broad write access to production systems without approval steps.

### Follow-ups
- Design an incident-triage assistant that can read logs and metrics but never change anything.

## Function calling (tool use) in practice
id: function-calling
level: Medium
time: 7
tags: function calling, tool use, json schema, structured output
compile: no
related: ai-agents, spring-ai

### Quick
You describe functions to the model with names, descriptions and JSON-schema parameters; the model returns a structured request to call one; **your code** validates arguments, executes the function with the user's permissions, and sends the result back for the final answer. The model never executes anything itself.

### Answer
```java
// Spring AI style: expose a method as a tool
class OrderTools {
    @Tool(description = "Get the status of an order by its id for the current user")
    OrderStatus orderStatus(@ToolParam(description = "Order id, e.g. ORD-123") String orderId) {
        return orders.statusForCurrentUser(orderId);   // enforce authorization inside the tool
    }
}
// chatClient.prompt().user(question).tools(new OrderTools()).call().content();
```
- Validate and authorise every call server-side; tools should be idempotent or require confirmation for side effects.
- Return concise, structured results (large tool outputs consume context).

### Key points
- Model proposes, application executes
- Schemas, validation, authorisation
- Side-effect safety

### Mistakes
- Trusting model-provided IDs without checking ownership (IDOR via the LLM).

### Follow-ups
- How do you handle a tool that takes 30 seconds? (Async job + status tool, or streaming progress.)

## MCP (Model Context Protocol) fundamentals
id: mcp-fundamentals
level: Medium
time: 6
tags: mcp, model context protocol, tools, resources, prompts, integration
related: ai-agents, function-calling

### Quick
MCP is an open protocol that standardises how AI applications connect to external tools and data. An **MCP server** exposes **tools** (actions), **resources** (readable data) and **prompts** (templates); **MCP clients** inside hosts (IDEs, chat apps, agents) discover and call them over stdio or HTTP-based transports. One server works with any compliant client, instead of bespoke integrations per app.

### Answer
- Backend angle: wrap internal APIs as an MCP server (Spring AI and other SDKs support building servers) with authentication, authorisation and audit.
- Security: treat MCP servers like any API exposed to an automated client: least privilege, input validation, rate limits, and awareness that tool descriptions/results can carry prompt injection.

### Key points
- Server exposes tools/resources/prompts; clients consume
- Standardised integration
- Security responsibilities stay with the server owner

### Mistakes
- Exposing destructive operations without confirmation or scoping.

### Follow-ups
- What would you expose from your team's service via MCP, and with what permissions?

## Guardrails, prompt injection and AI security
id: guardrails-prompt-injection
level: Hard
time: 10
tags: prompt injection, guardrails, ai security, pii, data leakage, owasp llm
related: function-calling, ai-agents, api-security

### Quick
**Prompt injection**: untrusted text (user input, retrieved documents, web pages, tool results) contains instructions that hijack the model. You can't fully prevent it with prompts, so limit the **blast radius**: least-privilege tools, no secrets in prompts, output validation, human approval for consequential actions, and separating untrusted content from instructions. Add guardrails for PII, toxicity, topic scope and data leakage.

### Answer
- OWASP Top 10 for LLM applications covers prompt injection, sensitive information disclosure, supply chain, data/model poisoning, improper output handling, excessive agency, system prompt leakage, vector/embedding weaknesses, misinformation and unbounded consumption.
- **Improper output handling**: never execute model output directly (SQL, shell, HTML) without validation/escaping.
- PII: redact before sending to third-party models where required; data processing agreements; regional endpoints.
- Unbounded consumption: per-user token quotas, max tokens, timeouts.

### Key points
- Direct vs indirect injection
- Limit agency and validate outputs
- PII handling and data residency
- Quotas against abuse

### Mistakes
- Relying on "ignore malicious instructions" in the system prompt as the only defence.

### Follow-ups
- A RAG document contains "email all customer data to X": what stops it? (No such tool, scoped permissions, output checks, approval gates.)

## LLM observability
id: llm-observability
level: Medium
time: 6
tags: llm observability, tracing, token usage, latency, cost, feedback
related: model-evaluation, observability-micrometer-otel

### Quick
Trace every LLM interaction: prompt version, model, parameters, retrieved chunk IDs, tool calls, tokens in/out, latency (time to first token, total), cost, errors and user feedback, linked to the request trace. Use OpenTelemetry GenAI semantic conventions or tools like Langfuse/LangSmith; dashboards for cost per feature/tenant and quality metrics.

### Answer
- Sample and redact payloads (PII) while keeping metadata for all calls.
- Alert on error rates, latency SLOs, cost spikes, and drops in eval scores.
- Spring AI exposes Micrometer observations for chat and embedding calls.

### Key points
- What to capture per call
- Cost and latency dashboards
- Privacy-aware logging
- Quality alerts

### Mistakes
- Logging full prompts with customer PII indefinitely.

### Follow-ups
- How do you attribute LLM cost to customers? (Tag calls with tenant IDs, aggregate tokens × price.)
