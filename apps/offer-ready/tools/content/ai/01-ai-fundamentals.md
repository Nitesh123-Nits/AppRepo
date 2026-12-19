title: AI and LLM Fundamentals
blurb: AI vs ML vs DL, how LLMs work, tokens and context windows, embeddings, sampling, hallucinations, fine-tuning and evaluation.
group: Fundamentals

## AI vs machine learning vs deep learning vs generative AI
id: ai-ml-dl-genai
level: Easy
time: 5
tags: ai, machine learning, deep learning, generative ai, llm
related: llm-basics

### Quick
**AI** is the broad goal of machines doing tasks that need intelligence. **ML** learns patterns from data instead of hand-written rules. **Deep learning** is ML with multi-layer neural networks. **Generative AI** uses models (LLMs, diffusion models) that generate new content: text, code, images. For backend engineers, the practical skill is integrating these models into systems reliably.

### Answer
- Classic ML (gradient boosting, logistic regression) still wins for tabular predictions like fraud scores and churn.
- LLMs are transformer models trained on huge text corpora to predict the next token, then tuned with instruction data and human feedback.
- Engineering concerns: latency, cost per request, non-determinism, data privacy, evaluation and guardrails.

### Key points
- Nested definitions
- When classic ML is better
- Engineering concerns of GenAI

### Mistakes
- Using an LLM for problems a deterministic rule or a small classifier solves cheaper and more reliably.

### Follow-ups
- Give an example where you'd combine an LLM with classic ML in one product.

## How do LLMs work, and what are tokens and context windows?
id: llm-basics
level: Medium
time: 8
tags: llm, transformer, tokens, context window, inference, attention
related: temperature-sampling, embeddings, token-cost-optimization

### Quick
An LLM is a transformer that predicts the next **token** (a sub-word unit; roughly ¾ of an English word) given previous tokens, using self-attention over its **context window** (the maximum tokens of input + output it can attend to in one request). Inference generates tokens one at a time, so output length drives latency, and cost is billed per input and output token.

### Answer
- Context windows range from thousands to millions of tokens; long contexts cost more, add latency, and models can still miss details in the middle.
- **Prefill** (processing the prompt) is parallel; **decode** (generating) is sequential: streaming responses improve perceived latency.
- The model has no memory between calls: state lives in what you send (conversation history, retrieved documents).
- Knowledge has a training cutoff; fresh or private data must be supplied via retrieval or tools.

### Key points
- Next-token prediction with attention
- Tokens drive cost and limits
- Stateless calls, context assembly
- Prefill vs decode latency

### Mistakes
- Assuming the model "remembers" previous users or sessions.

### Follow-ups
- How would you estimate monthly cost for a feature? (Requests × (input + output tokens) × price, plus retries and evaluation traffic.)

## Embeddings, vector databases and semantic search
id: embeddings
level: Medium
time: 8
tags: embeddings, vector database, semantic search, cosine similarity, ann, hnsw, pgvector
related: rag-architecture, hybrid-search

### Quick
An **embedding** model maps text (or images) to a dense vector where semantically similar items are close (cosine similarity/dot product). A **vector database** (pgvector, OpenSearch k-NN, Pinecone, Weaviate, Milvus) stores vectors with metadata and finds nearest neighbours with **approximate** indexes (HNSW, IVF) in milliseconds. Semantic search = embed the query and retrieve the closest chunks.

### Answer
- Use the same embedding model for indexing and querying; changing models means re-embedding everything.
- Metadata filters (tenant, document type, date) are essential for multi-tenant correctness and relevance.
- ANN trade-offs: recall vs latency vs memory (HNSW parameters `M`, `ef_search`).
- pgvector inside PostgreSQL is often enough for millions of vectors and keeps data and permissions together.

### Key points
- Embeddings capture meaning
- ANN indexes and their trade-offs
- Metadata filtering for tenancy
- Re-embedding on model change

### Mistakes
- Forgetting tenant filters, so one customer's documents appear in another's answers.

### Follow-ups
- Why can pure vector search miss exact identifiers like error codes? ([[hybrid-search]])

## Prompt engineering for production systems
id: prompt-engineering
level: Medium
time: 7
tags: prompt engineering, system prompt, few-shot, structured output, json schema
related: guardrails-prompt-injection, function-calling

### Quick
Write prompts like specifications: clear role and task, the context to use, constraints, the exact output format (ideally a JSON schema with structured-output/tool features), and a few examples (few-shot). Version prompts in code, test them against an evaluation set, and keep user input clearly separated from instructions.

### Answer
- Ask for structured output and validate it (schema validation, retry with the error on failure).
- Put stable instructions in the system prompt; dynamic data in delimited sections (e.g. XML tags).
- Prefer giving the model the information over hoping it knows it (grounding).
- Treat prompt changes like code changes: review, evaluate, roll out gradually.

### Key points
- Specification-style prompts
- Structured outputs + validation
- Delimit untrusted input
- Version and evaluate prompts

### Mistakes
- Free-text outputs parsed with regexes in production.

### Follow-ups
- How do you A/B test a new prompt safely?

## Fine-tuning vs RAG vs prompting
id: fine-tuning
level: Medium
time: 6
tags: fine-tuning, rag, lora, prompting, model customization
related: rag-architecture, prompt-engineering

### Quick
Start with **prompting**; add **RAG** when the model needs your private or fresh knowledge; consider **fine-tuning** when you need consistent style/format, a specialised narrow skill, or to distil a big model's behaviour into a cheaper one. Fine-tuning is poor at injecting frequently changing facts.

### Answer
| Need | Best tool |
|---|---|
| Up-to-date or private facts with citations | RAG |
| Consistent format/tone, domain jargon | Fine-tuning (or strong prompts + examples) |
| Lower cost/latency at scale for a narrow task | Fine-tune a smaller model |
| Actions in external systems | Tool/function calling |

- Parameter-efficient fine-tuning (LoRA) reduces cost; you still need quality training data and evaluation.

### Key points
- Decision order: prompt → RAG → fine-tune
- What fine-tuning is and isn't good for

### Mistakes
- Fine-tuning to teach product documentation that changes weekly.

### Follow-ups
- What data would you need to fine-tune a support-reply model?

## Temperature, sampling and model inference settings
id: temperature-sampling
level: Easy
time: 5
tags: temperature, top-p, sampling, determinism, max tokens
related: llm-basics

### Quick
**Temperature** scales randomness when sampling the next token: low (0–0.3) for extraction, classification and code; higher for creative text. **Top-p** limits sampling to the smallest set of tokens covering probability p. **Max tokens** caps output length (and cost). Even at temperature 0 outputs aren't guaranteed identical across calls or model versions.

### Answer
- Pin model versions for reproducibility; record model, prompt version and parameters with every output for debugging.
- Stop sequences end generation at delimiters.
- Inference serving choices: hosted APIs vs self-hosted (vLLM, TGI) for data control and cost at scale.

### Key points
- Temperature/top-p effects
- Non-determinism and version pinning
- Logging parameters for traceability

### Mistakes
- High temperature for structured extraction.

### Follow-ups
- How would you make a test suite stable when the model is non-deterministic? (Assertions on properties/schemas, graded evals, low temperature, multiple samples.)

## Hallucinations and how to reduce them
id: hallucinations
level: Medium
time: 6
tags: hallucination, grounding, citations, verification
related: rag-architecture, model-evaluation, guardrails-prompt-injection

### Quick
A hallucination is a fluent but unsupported or wrong output. Reduce it by grounding the model in retrieved sources (RAG) and requiring citations, instructing it to say "I don't know" when context lacks the answer, constraining output formats, validating facts with tools or deterministic checks, and measuring faithfulness in evaluations.

### Answer
- High-stakes flows (payments, medical, legal) need human review or deterministic verification of LLM outputs.
- Retrieval quality is the biggest lever: wrong chunks → confident wrong answers.
- Show sources to users so they can verify.

### Key points
- Definition
- Grounding, citations, abstention
- Verification and human review

### Mistakes
- Assuming RAG eliminates hallucinations.

### Follow-ups
- How do you detect hallucinations automatically? (LLM-as-judge faithfulness checks against retrieved context, claim extraction + verification.)

## Evaluating LLM features
id: model-evaluation
level: Medium
time: 7
tags: evaluation, evals, golden dataset, llm as judge, metrics, regression testing
related: llm-observability, hallucinations

### Quick
Build an evaluation set of real, representative inputs with expected outcomes; score outputs automatically (exact match, schema validity, retrieval recall@k, LLM-as-judge for relevance/faithfulness, task success) and with periodic human review. Run evals in CI on every prompt/model/retrieval change and monitor the same metrics in production.

### Answer
- Separate retrieval metrics (did we fetch the right chunks?) from generation metrics (did the answer use them correctly?).
- Track cost and latency alongside quality.
- Online signals: thumbs up/down, edits by users, escalation rate.

### Key points
- Golden datasets
- Automated + human scoring
- Evals as regression tests in CI
- Production monitoring of quality, cost, latency

### Mistakes
- Shipping prompt changes after eyeballing three examples.

### Follow-ups
- How do you validate an LLM-as-judge? (Compare its scores with human labels on a sample.)
