## Glossary

| Term | Meaning |
|---|---|
| A2A | Agent2Agent protocol: open standard for agents to discover each other (Agent Cards) and exchange tasks |
| Agent | LLM running in a loop that chooses tools and steps toward a goal |
| ANN | Approximate nearest neighbour search (HNSW, IVF, PQ) |
| BM25 | Classic keyword relevance ranking used in sparse retrieval |
| Chunking | Splitting documents into retrievable units |
| Constrained decoding | Masking illegal tokens so output matches a grammar or schema |
| Context window | Max tokens (input + output) a model can attend to in one call |
| Continuous batching | Requests join/leave a running GPU batch at every decode step |
| Cross-encoder | Model scoring a (query, document) pair jointly; used for reranking |
| Distillation | Training a small student model to imitate a large teacher |
| DPO | Direct Preference Optimization: preference tuning without a separate reward model |
| Embedding | Dense vector representing meaning |
| Eval | Automated test that scores AI outputs against criteria |
| Faithfulness | Degree to which an answer is supported by retrieved context |
| GraphRAG | RAG using a knowledge graph of extracted entities and relations |
| Guardrail | Policy check on inputs, outputs or actions around a model |
| HITL | Human-in-the-loop: review, approval or takeover by a person |
| HNSW | Hierarchical Navigable Small World graph index for ANN |
| HyDE | Hypothetical Document Embeddings: embed a generated answer for retrieval |
| KV cache | Cached attention keys/values of past tokens during generation |
| LLM-as-judge | Using a model with a rubric to grade outputs |
| LoRA | Low-Rank Adaptation: train small matrices B·A beside frozen weights |
| MCP | Model Context Protocol: standard for connecting AI apps to tools, resources and prompts |
| MoE | Mixture of Experts: only some expert sub-networks run per token |
| PagedAttention | vLLM's block-based KV-cache memory management |
| PEFT | Parameter-Efficient Fine-Tuning |
| Prefill / Decode | Parallel prompt processing / sequential token generation |
| Prompt caching | Re-using computation for identical prompt prefixes |
| Prompt injection | Untrusted text altering a model's behaviour |
| QLoRA | LoRA on top of a 4-bit quantized frozen base model |
| Quantization | Storing weights/activations with fewer bits |
| RAG | Retrieval-Augmented Generation |
| Reranking | Re-ordering retrieved candidates with a more accurate model |
| RRF | Reciprocal Rank Fusion: rank-based merging of result lists |
| SFT | Supervised fine-tuning on input → output pairs |
| Speculative decoding | Draft model proposes tokens, large model verifies in parallel |
| Temperature / top-p | Sampling controls for randomness |
| Token | Unit of text a model reads and writes |
| TTFT / TPOT | Time to first token / time per output token |
| vLLM | High-throughput open-source LLM inference server |

## 12-Week Learning Checklist

| Week | Focus | Build |
|---|---|---|
| 1 | Part 01: tokens, inference, context | Token-budget guard + streaming chat endpoint in Spring Boot |
| 2 | Part 02: prompts, context, structured output | Email classifier returning a validated record |
| 3 | Part 03: embeddings, vector search | pgvector index over your team's docs |
| 4 | Part 04: chunking, hybrid, rerank | Hybrid retriever with RRF + reranker |
| 5 | Part 04: rewriting, citations | Conversational RAG with sources and "not found" path |
| 6 | Part 06: evals and datasets | 100-case golden set + CI eval job with score diff |
| 7 | Part 06: tracing | OpenTelemetry traces in Grafana Tempo for every step |
| 8 | Part 05: tools and workflows | Router + two chains + one tool with authorisation |
| 9 | Part 05: MCP, memory, HITL | MCP server exposing your tools; approval workflow |
| 10 | Part 07: guardrails and injection | PII redaction, policy checks, injection test suite |
| 11 | Part 08: routing, caching, serving | AI gateway with fallback, caching and cost metrics; try vLLM locally |
| 12 | Parts 09–10: adaptation, architecture | LoRA fine-tune a small model on one task; write the architecture doc |

:::key
Ship one end-to-end project, such as an internal docs assistant with evals, tracing, guardrails and a gateway. It teaches more than ten tutorials and makes a strong interview story.
:::

## Further Reading

- Vaswani et al., *Attention Is All You Need* (2017): the Transformer.
- Lewis et al., *Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks* (2020).
- Kwon et al., *Efficient Memory Management for LLM Serving with PagedAttention* (2023): vLLM.
- Hu et al., *LoRA: Low-Rank Adaptation of Large Language Models* (2021); Dettmers et al., *QLoRA* (2023).
- Liu et al., *Lost in the Middle: How Language Models Use Long Contexts* (2023).
- Edge et al., *From Local to Global: A Graph RAG Approach to Query-Focused Summarization* (2024).
- Anthropic, *Building Effective Agents* (2024): workflow and agent patterns.
- OWASP, *Top 10 for LLM Applications*.
- Specifications: modelcontextprotocol.io, a2a-protocol.org, OpenTelemetry GenAI semantic conventions.
- Spring AI reference documentation (docs.spring.io/spring-ai).
