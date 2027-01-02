---
name: rag-pipeline
description: "Designs retrieval-augmented generation - ingestion, chunking, embeddings, vector databases, hybrid search, reranking, permissions, citations and retrieval evaluation. Use when building question answering over documents, semantic search, or fixing wrong, missing or unsupported RAG answers."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# RAG and Vector Search

## Purpose

Answer from your own documents, with sources, and say so when the documents hold no answer.

## Scope

Covers ingestion, retrieval and grounded answers. Prompt design is in context-engineering.

## When to use

- Questions over documents that are too many, too private or too fresh for the model.
- Semantic search.

## When not to use

- The material fits in the context window and rarely changes. Put it in the prompt and cache it.
- Questions about totals or current records. Give the model a query tool.

## Prerequisites

- Fifty real questions, each with the passage that answers it.

## Core principles

- Most bad answers are retrieval failures. Measure retrieval on its own.
- Vectors find similar meaning. Keywords find exact names, codes and numbers. You need both.
- Permissions apply to passages, not to the chat.

## Mandatory engineering rules

1. Keep source id, title, section, version, language, access rights and update time with each chunk.
2. Split along the structure of the document (headings, clauses, functions), at roughly 300 to 800 tokens. Do not cut tables or code.
3. Put the document title and heading path in front of the chunk text before embedding it.
4. Use the same embedding model and version for documents and queries. Store the version, and re-embed everything when it changes.
5. Combine keyword and vector results with reciprocal rank fusion, then rerank the top 50 or so, and pass on 5 to 10.
6. Filter by tenant and permission **inside** the search query. Filtering afterwards leaks by count and leaves too few results.
7. Ask for a citation per claim, and check in code that each cited id was really provided.
8. When the best result is weak, answer "not found in the documents", and offer the closest sources.
9. Update incrementally: detect changed documents by hash, and delete chunks of removed ones.
10. Treat retrieved text as untrusted input.
11. Measure recall@k and ranking quality for retrieval, and faithfulness and completeness for answers, separately.

## Recommended implementation patterns

- Start with PostgreSQL and pgvector. Move to a dedicated store when size, filtering or latency demands it.
- Rewrite follow-up questions into standalone ones before searching.
- Search small chunks, and give the model the surrounding section.
- Store an embedding cache by content hash.

## Project structure

```
rag/
├── ingest/   Loader, Chunker, EmbeddingJob
├── search/   HybridSearch, Reranker
├── answer/   AnswerService, CitationCheck
└── evals/    questions.jsonl
```

## Naming conventions

- Chunk ids are stable and readable: `handbook-v7#leave/3`.

## Security requirements

- Scan uploads, and limit who can add documents. A poisoned document speaks to every user.
- Embeddings can reveal their text. Protect them like the source.
- Delete chunks, embeddings and caches when a document must be forgotten.

## Performance considerations

- HNSW indexes trade memory for speed. Raise `ef_search` when filters reduce recall.
- Reranking usually costs tens to hundreds of milliseconds. Measure what it gains.

## Testing requirements

- For each test question, check that the right chunk is in the top k before looking at answers.
- Include questions with no answer in the documents.
- Ask as a user without access, and expect nothing from restricted documents.

## Anti-patterns

- Fixed 1,000-character chunks across tables and headings.
- Tuning the prompt while the right passage is never retrieved.
- A similarity threshold copied from another embedding model.
- Showing sources that were retrieved but not used.

## Code examples

- [`examples/hybrid-search.sql`](examples/hybrid-search.sql): Keyword and vector search combined, with permissions applied in both branches.

## Implementation checklist

- [ ] Recall@k is measured on real questions.
- [ ] Keyword and vector results are combined.
- [ ] Permission filters are inside the search.
- [ ] Every citation is verified in code.
- [ ] "Not found" is a tested outcome.

## Definition of Done

- Retrieval and answer quality meet agreed numbers on the evaluation set.
- A changed or deleted document is reflected within the promised time.

## References

- [pgvector](https://github.com/pgvector/pgvector)
- [Anthropic: contextual retrieval](https://www.anthropic.com/news/contextual-retrieval)
- [Reciprocal rank fusion (paper)](https://plg.uwaterloo.ca/~gvcormac/cormacksigir09-rrf.pdf)
