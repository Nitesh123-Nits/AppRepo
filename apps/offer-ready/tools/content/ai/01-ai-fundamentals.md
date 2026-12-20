title: AI and LLM Fundamentals
blurb: AI vs ML vs DL, how LLMs work, tokens and context windows, embeddings, sampling, hallucinations, fine-tuning and evaluation.
group: Fundamentals

<!-- roadmap:start -->
### AI Engineering roadmap
Work down the core path in order. Finish the **must know** topics on the left of each step before moving on; the **go deeper** topics on the right are what separates a good answer from a senior one. Tap the roadmap to enlarge it.

![AI Engineering roadmap: core path down the middle, must-know topics on the left, go-deeper topics on the right](illus:roadmap-ai)

1. **LLM foundations** · [[ai-fundamentals|AI and LLM Fundamentals]]: AI vs ML vs DL, How LLMs work, Tokens & context, Embeddings. *Go deeper:* Sampling settings, Fine-tuning vs RAG.
2. **Prompting & quality** · [[ai-fundamentals|AI and LLM Fundamentals]]: Prompt engineering, Hallucinations, Evaluation. *Go deeper:* Eval datasets.
3. **RAG** · [[ai-application-architecture|AI Application Architecture]]: RAG end to end, Chunking, Hybrid search. *Go deeper:* Reranking.
4. **Agents & tools** · [[ai-application-architecture|AI Application Architecture]]: Tool calling, Agent loops, MCP basics. *Go deeper:* Agentic workflows.
5. **Safe & observable** · [[ai-application-architecture|AI Application Architecture]]: Guardrails, Prompt injection, LLM observability. *Go deeper:* Red teaming.
6. **Java + AI** · [[java-backend-and-ai|Java Backend and AI]]: Spring AI, RAG service in Java, Streaming responses. *Go deeper:* Cost optimisation, Caching & async AI.
<!-- roadmap:end -->

## AI vs machine learning vs deep learning vs generative AI
id: ai-ml-dl-genai
level: Easy
time: 5
tags: ai, machine learning, deep learning, generative ai, llm
related: llm-basics

### Quick
**AI** is the broad goal of machines doing tasks that need intelligence. **ML** learns patterns from data instead of hand-written rules. **Deep learning** is ML with multi-layer neural networks. **Generative AI** uses models (LLMs, diffusion models) that generate new content: text, code, images. For backend engineers, the practical skill is integrating these models into systems reliably.

### Explanation
These terms are nested, from broadest to most specific:

- **Artificial Intelligence (AI)**: any technique that makes computers perform tasks that seem to need intelligence: rule-based expert systems, search/planning, and learning systems.
- **Machine Learning (ML)**: AI that **learns patterns from data** instead of hand-written rules. You give examples (transactions labelled fraud/not fraud) and an algorithm learns a model that predicts on new data. Types: **supervised** (labelled data: classification, regression), **unsupervised** (clustering, anomaly detection), **reinforcement learning** (learning by reward). Classic algorithms: linear/logistic regression, decision trees, random forests, gradient boosting (XGBoost).
- **Deep Learning (DL)**: ML using **neural networks with many layers**, which learn features automatically from raw data (pixels, audio, text). Needs lots of data and compute (GPUs); powers image recognition, speech, translation.
- **Generative AI**: deep learning models that **generate new content** (text, images, code, audio) rather than just classifying. **Large Language Models (LLMs)** like GPT, Claude, Gemini and Llama are transformer-based generative models trained on huge text corpora to predict the next token.

**Practical difference for a backend engineer**
| | Traditional ML | Generative AI (LLMs) |
|---|---|---|
| Typical task | Predict a number/class (fraud score, churn, demand) | Understand and generate language, summarise, extract, answer, write code |
| Build | Collect labelled data, train/evaluate your own model | Usually call a pre-trained model via API, add prompts, retrieval (RAG), tools |
| Output | Deterministic score | Probabilistic text; can be wrong (hallucinations) |
| Integration | Model serving endpoint + features | Prompt management, RAG, guardrails, cost/latency control |

**Example**: a bank uses gradient boosting for real-time fraud scores (classic ML) and an LLM to summarise customer complaints and draft responses (generative AI).

### Answer
- Classic ML (gradient boosting, logistic regression) still wins for tabular predictions like fraud scores and churn.
- LLMs are transformer models trained on huge text corpora to predict the next token, then tuned with instruction data and human feedback.
- Engineering concerns: latency, cost per request, non-determinism, data privacy, evaluation and guardrails.

### How to say it in the interview
"AI is the broad field; machine learning is the subset that learns patterns from data, supervised, unsupervised or by reinforcement; deep learning uses multi-layer neural networks that learn features from raw data; and generative AI, including LLMs, uses deep models to produce new content. As a backend engineer I'd use classic ML for predictions like fraud scores and integrate LLMs via APIs with prompts, retrieval and guardrails for language tasks, while handling their probabilistic, sometimes wrong outputs."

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

### Explanation
An **LLM (Large Language Model)** is a neural network (a **transformer**) trained to **predict the next token** given the previous ones. Trained on enormous amounts of text and then fine-tuned to follow instructions (and aligned with human feedback), it can answer questions, summarise, translate, write code and reason step by step, all by repeatedly predicting the next token.

**Tokens**
- Models don't read characters or words but **tokens**: chunks of text from a fixed vocabulary (roughly ¾ of an English word on average; "unbelievable" might be 3 tokens; code and non-English text often use more tokens).
- **Pricing and limits are in tokens**: you pay per input token and (more expensive) per output token.

**Context window**
- The maximum number of tokens the model can consider at once: system prompt + conversation history + retrieved documents + the answer it generates. Modern models range from tens of thousands to over a million tokens.
- Anything outside the window is invisible to the model; **the model has no memory between calls**: chat apps resend the conversation each time.
- Bigger contexts cost more, add latency, and models may attend less reliably to information buried in the middle, so retrieval of the relevant parts (RAG) often beats stuffing everything in.

**How generation works**: the prompt is processed, then the model outputs a probability distribution over the next token; a **sampling** strategy (temperature, top-p) picks one; it's appended and the process repeats until a stop condition. This is why output streams token by token and why latency grows with output length.

**Implications for engineering**: knowledge has a **training cutoff** (needs RAG/tools for fresh or private data), answers can be **confidently wrong**, outputs vary between calls, and cost/latency scale with tokens.

### Answer
- Context windows range from thousands to millions of tokens; long contexts cost more, add latency, and models can still miss details in the middle.
- **Prefill** (processing the prompt) is parallel; **decode** (generating) is sequential: streaming responses improve perceived latency.
- The model has no memory between calls: state lives in what you send (conversation history, retrieved documents).
- Knowledge has a training cutoff; fresh or private data must be supplied via retrieval or tools.

### How to say it in the interview
"An LLM is a transformer trained to predict the next token, then instruction-tuned, so it generates text by repeatedly sampling the next token. Tokens are sub-word units and both cost and limits are counted in them. The context window caps what the model can see in one call, including the prompt, history, retrieved documents and output, and the model has no memory between calls. That's why we use retrieval for fresh or private data, control token usage for cost and latency, and validate outputs."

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

### Explanation
An **embedding** is a list of numbers (a vector, e.g. 768 or 1,536 dimensions) produced by an **embedding model** that captures the **meaning** of text (or images). Texts with similar meaning get vectors that are close together, even if they share no words: "How do I reset my password?" and "I forgot my login credentials" end up near each other.

![Distance between vectors approximates difference in meaning](illus:embeddings)

**Similarity**: measured with **cosine similarity** (angle between vectors) or dot product/Euclidean distance.

**Semantic search with embeddings**
1. **Index time**: split documents into chunks, compute an embedding for each chunk, store vectors + text + metadata in a **vector database**.
2. **Query time**: embed the user's question with the **same model**, find the nearest vectors (top-k), return those chunks.

**Vector databases and indexes**: exact nearest-neighbour search over millions of vectors is slow, so they use **approximate nearest neighbour (ANN)** indexes such as **HNSW** (graph-based, fast and accurate, memory-hungry) or **IVF** (clusters), trading a little recall for big speed gains. Options: **pgvector** (PostgreSQL extension, great if you already run Postgres), OpenSearch/Elasticsearch k-NN, Pinecone, Weaviate, Qdrant, Milvus, Redis.

**Important details**
- Use the same embedding model for documents and queries; re-embed everything if you change models.
- **Metadata filtering** (tenant, document type, access rights) is essential in multi-tenant apps.
- Embeddings capture meaning but can miss exact matches (product codes, error ids): combine with keyword search (**hybrid search**).

**Uses beyond RAG**: deduplication, clustering support tickets, recommendations ("similar products"), classification.

### Answer
- Use the same embedding model for indexing and querying; changing models means re-embedding everything.
- Metadata filters (tenant, document type, date) are essential for multi-tenant correctness and relevance.
- ANN trade-offs: recall vs latency vs memory (HNSW parameters `M`, `ef_search`).
- pgvector inside PostgreSQL is often enough for millions of vectors and keeps data and permissions together.

### How to say it in the interview
"An embedding is a vector produced by an embedding model so that semantically similar text lands close together, measured with cosine similarity. For semantic search I chunk documents, embed and store them with metadata in a vector store like pgvector or OpenSearch, embed the query with the same model and retrieve the nearest chunks through an approximate index like HNSW. I add metadata filters for tenancy and permissions, and combine with keyword search because embeddings can miss exact identifiers."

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

### Explanation
A **prompt** is everything you send the model; in production it's a carefully designed, versioned piece of your system, not a one-off chat message.

**Structure of a production prompt**
- **System prompt**: role, task, rules and boundaries ("You are a support assistant for Acme Bank. Answer only from the provided context. If the answer isn't there, say you don't know. Never reveal account numbers.").
- **Context**: retrieved documents, user data, tool results, clearly delimited (XML-style tags or headings) so the model can tell instructions from data.
- **Task instructions**: specific and positive ("Summarise in 3 bullet points for a non-technical customer").
- **Examples (few-shot)**: 1–3 input/output examples showing the exact format and tone.
- **Output format**: request **structured output** (JSON matching a schema) for anything parsed by code; use the provider's JSON/structured-output mode or tool calling and validate the result.

**Techniques**
- Be explicit about edge cases and what to do when unsure.
- Ask for step-by-step reasoning for complex tasks (or use models with built-in reasoning), but don't expose internal reasoning to users if not needed.
- Split complex workflows into several smaller prompts (prompt chaining) rather than one giant prompt.
- Put long documents before the question; restate key constraints at the end for very long prompts.

**Engineering the prompt lifecycle**
- **Version prompts** like code (templates in the repo or a prompt registry), with variables filled at runtime.
- **Evaluate** changes against a test set before deploying (prompt regressions are real).
- **Protect** against prompt injection: treat user input and retrieved content as data, not instructions.
- Monitor token usage, latency and quality in production.

### Answer
- Ask for structured output and validate it (schema validation, retry with the error on failure).
- Put stable instructions in the system prompt; dynamic data in delimited sections (e.g. XML tags).
- Prefer giving the model the information over hoping it knows it (grounding).
- Treat prompt changes like code changes: review, evaluate, roll out gradually.

### How to say it in the interview
"I treat prompts as versioned code: a system prompt with role, rules and refusal behaviour, clearly delimited context, specific instructions, a few examples, and a required structured output format validated by code. I break complex tasks into chained prompts, evaluate every change against a test set before release, separate untrusted input from instructions to limit injection, and monitor cost, latency and quality."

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

### Explanation
Three ways to adapt an LLM to your use case, in order of cost and complexity:

**1. Prompting** (instructions + examples)
- Fastest and cheapest; change behaviour, tone and format instantly.
- Limited by the context window and by what the model already knows.

**2. RAG (Retrieval-Augmented Generation)**
- Retrieve relevant documents at request time and put them in the prompt.
- Best for **knowledge**: private, frequently changing or large information (policies, product docs, tickets), with **citations** and access control. Update knowledge by updating the index, not the model.

**3. Fine-tuning**
- Further train a model on your examples (input → ideal output), producing a customised model. Parameter-efficient methods (LoRA) make it cheaper.
- Best for **behaviour and form**: consistent style/tone, a specific output format or classification scheme, domain-specific language, shortening prompts for high-volume tasks, or distilling a large model's behaviour into a smaller, cheaper one.
- Costs: curated training data (hundreds to thousands of quality examples), training runs, evaluation, hosting/versioning, and retraining when requirements change. **Not a good way to add facts**: it doesn't reliably memorise knowledge, can't cite sources, and goes stale.

| Need | Best approach |
|---|---|
| Answer from company documents that change weekly | RAG |
| Consistent JSON extraction format, high volume, lower cost | Fine-tune (or structured outputs first) |
| New task quickly, few examples | Prompting with few-shot examples |
| Domain tone + private knowledge | Fine-tune for style + RAG for facts |

**Rule of thumb**: start with prompting, add RAG for knowledge, and fine-tune only when evaluations show prompting/RAG can't reach the required quality, cost or latency.

### Answer
| Need | Best tool |
|---|---|
| Up-to-date or private facts with citations | RAG |
| Consistent format/tone, domain jargon | Fine-tuning (or strong prompts + examples) |
| Lower cost/latency at scale for a narrow task | Fine-tune a smaller model |
| Actions in external systems | Tool/function calling |

- Parameter-efficient fine-tuning (LoRA) reduces cost; you still need quality training data and evaluation.

### How to say it in the interview
"Prompting is the fastest way to steer behaviour; RAG is the right way to give the model private or changing knowledge with citations, since updating the index is easy; fine-tuning trains the model on examples and is best for consistent style, formats or domain behaviour, or for making a smaller model cheaper, but it's poor at adding facts and costs data, training and maintenance. I start with prompting, add RAG for knowledge, and fine-tune only when evaluations prove it's needed."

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

### Explanation
At each step the model produces a probability for every possible next token. **Sampling settings** decide how the next token is picked from that distribution.

- **Temperature** scales the distribution:
  - **0 (or near 0)**: almost always the most likely token → focused, repeatable output. Use for extraction, classification, SQL/code generation, factual Q&A over documents.
  - **0.7–1.0**: more diverse, creative output: brainstorming, marketing copy, varied phrasing.
  - Higher values increase randomness and the chance of nonsense.
- **Top-p (nucleus sampling)**: sample only from the smallest set of tokens whose cumulative probability reaches p (e.g. 0.9), cutting off unlikely tokens. Usually adjust temperature **or** top-p, not both.
- **Top-k**: sample from the k most likely tokens.
- **Max tokens**: caps output length (and cost); too low truncates answers.
- **Stop sequences**: end generation at specific strings.
- **Frequency/presence penalties** (some providers): discourage repetition.
- **Seed** (some providers): improves reproducibility, though not guaranteed across model versions.

**Important**: even at temperature 0, outputs aren't guaranteed identical across calls or model versions, so tests should check properties (valid JSON, required fields, contains the right facts), not exact strings. Reasoning models may restrict or ignore some sampling parameters.

**Other inference settings that matter in production**: model choice (bigger = smarter, slower, costlier), streaming, timeouts, retries, and structured output modes.

### Answer
- Pin model versions for reproducibility; record model, prompt version and parameters with every output for debugging.
- Stop sequences end generation at delimiters.
- Inference serving choices: hosted APIs vs self-hosted (vLLM, TGI) for data control and cost at scale.

### How to say it in the interview
"Temperature controls randomness: near zero for deterministic tasks like extraction, classification and grounded answers, higher for creative work. Top-p or top-k restrict sampling to the most likely tokens, and I tune one of them rather than both. Max tokens and stop sequences control length and cost. Even at temperature zero outputs can vary, so I test properties like schema validity and facts rather than exact text."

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

### Explanation
A **hallucination** is a fluent, confident answer that's **false or unsupported**: invented facts, fake citations, wrong API names, made-up policy details. It happens because LLMs generate plausible text, not verified truth; when information is missing from their training or context, they still produce something likely-sounding.

**Ways to reduce them (layered)**
1. **Grounding with RAG**: give the model the relevant source documents and instruct it to answer **only** from them, citing sources, and to say "I don't know" when the context doesn't contain the answer.
2. **Better retrieval**: most "hallucinations" in RAG apps are retrieval failures; improve chunking, hybrid search, reranking, and metadata filtering.
3. **Prompt design**: explicit refusal behaviour, clear scope, examples of good "I don't have that information" answers.
4. **Low temperature** for factual tasks.
5. **Structured outputs and validation**: JSON schemas, type checks, and business-rule validation of extracted values (e.g. an amount must match the invoice total).
6. **Tools instead of memory**: for facts like current prices, account balances or calculations, have the model call an API/function rather than answer from memory.
7. **Verification steps**: a second check (citation verification: does each claim appear in the cited chunk? an LLM-as-judge for faithfulness, rule-based checks).
8. **Human in the loop** for high-stakes outputs (medical, legal, financial actions).
9. **Evaluation and monitoring**: measure groundedness/faithfulness on test sets and sample production traffic; collect user feedback.
10. **UX**: show sources, let users verify, label AI-generated content.

### Answer
- High-stakes flows (payments, medical, legal) need human review or deterministic verification of LLM outputs.
- Retrieval quality is the biggest lever: wrong chunks → confident wrong answers.
- Show sources to users so they can verify.

### How to say it in the interview
"Hallucinations are plausible but unsupported answers, because LLMs generate likely text rather than verified facts. I reduce them by grounding answers in retrieved sources with instructions to cite and to say I don't know, improving retrieval quality, using low temperature, calling tools for live facts and calculations, validating structured outputs against schemas and business rules, adding verification or human review for high-stakes outputs, and measuring faithfulness continuously."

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

### Explanation
LLM features fail silently: a prompt tweak or model upgrade can make answers worse without any exception. **Evaluation** turns quality into numbers you can track.

**Build an evaluation set**
- 50–500 representative inputs (real anonymised queries, edge cases, adversarial cases, questions with no answer), each with expected outputs or grading criteria.
- Keep it versioned; add every production failure as a new test case.

**Metrics by task**
- **Classification/extraction**: accuracy, precision/recall, exact match per field, schema validity rate.
- **RAG retrieval**: recall@k / hit rate (is the right chunk retrieved?), MRR/nDCG (is it ranked high?).
- **RAG generation**: **faithfulness/groundedness** (claims supported by retrieved context), **answer relevance**, correctness vs a reference, citation accuracy.
- **Safety**: refusal correctness, toxicity, PII leakage, prompt-injection resistance.
- **Operational**: latency (p50/p95), tokens and cost per request, error/timeout rate.

**How to grade**
- **Deterministic checks** where possible (JSON schema, regex, numeric equality).
- **LLM-as-a-judge** with a rubric for subjective qualities (faithfulness, helpfulness); calibrate it against human labels and watch for bias.
- **Human review** for a sample, especially high-stakes domains.
- Tools: Ragas, DeepEval, promptfoo, LangSmith, custom harnesses in CI.

**Process**
- **Offline**: run the eval suite in CI for every prompt/model/retrieval change, compare with the baseline, block regressions.
- **Online**: A/B tests, user feedback (thumbs up/down), implicit signals (copy, retry, escalation to human), sampled traces reviewed regularly.

### Answer
- Separate retrieval metrics (did we fetch the right chunks?) from generation metrics (did the answer use them correctly?).
- Track cost and latency alongside quality.
- Online signals: thumbs up/down, edits by users, escalation rate.

### How to say it in the interview
"I build a versioned evaluation set of real, edge-case and adversarial inputs with expected answers or rubrics, and measure task-specific metrics: accuracy or field-level exact match for extraction, retrieval recall and ranking for RAG, faithfulness and relevance for generated answers, safety, plus latency and cost. Grading uses deterministic checks first, then an LLM judge calibrated against humans. The suite runs in CI on every prompt, model or retrieval change, and production adds feedback signals and sampled reviews."

### Key points
- Golden datasets
- Automated + human scoring
- Evals as regression tests in CI
- Production monitoring of quality, cost, latency

### Mistakes
- Shipping prompt changes after eyeballing three examples.

### Follow-ups
- How do you validate an LLM-as-judge? (Compare its scores with human labels on a sample.)
