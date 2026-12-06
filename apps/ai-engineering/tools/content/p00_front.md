## How to Read This Book

This book expands a 10-stage AI engineering roadmap into a practical handbook. Each roadmap item becomes one short chapter. Every chapter follows the same shape:

- **The idea** in plain terms, and why it exists.
- **How it works**, usually with a diagram.
- **A table or code sample** you can apply: Java + Spring AI 2.x for application code, Python where it is the industry standard (vLLM, PEFT, training).
- **Key** and **Pitfall** boxes with the lessons that usually come from production incidents.
- **TL;DR**, three lines to revise from.

:::flow The roadmap as one system
01 Fundamentals: what a model is
02 Prompting & Context: how to instruct it
03 Representations: how meaning becomes searchable
04 RAG: grounding answers in your data
05 Tools & Agents: taking actions
06 Evaluation: proving it works
07 Safety: keeping it secure
08 LLMOps & Serving: running it at scale
09 Adaptation: changing the model itself
10 Advanced: multimodal, graphs, architecture, product
:::

### Suggested paths

| You want to… | Read |
|---|---|
| Ship a RAG assistant at work | 01 → 02 → 03 → 04 → 06 → 07 → 8.1–8.2 |
| Build agents | 01 → 02 → 05 → 06.4 → 07.3 → 10.3 |
| Prepare for AI-engineering interviews | All parts in order, then the Glossary and the checklist |
| Self-host open models | 01 → 08 → 09 |

:::key
AI engineering is **software engineering with a probabilistic component**. Your distributed-systems skills (APIs, queues, caching, idempotency, observability, failure handling) are the foundation. This book adds the model-specific layer on top.
:::

*The chapter structure follows the "AI Engineering — Ultimate Roadmap" index by Neo Kim. Library and API references reflect the state of the ecosystem in December 2026; verify version-specific details against current documentation.*
