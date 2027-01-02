---
name: agent-workflows
description: "Designs agentic systems - when to use a fixed workflow or an agent, tool design, loop limits, human approval, state, multi-agent orchestration and recovery. Use when building AI agents, tool or function calling, LangGraph workflows, or reviewing agent safety and reliability."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# Agentic Workflows and Tool Calling

## Purpose

Let a model decide the next step where that helps, and keep the consequences under the control of code and people.

## Scope

Covers loops, tools, state and supervision. Exposing tools to others is in mcp-server-development.

## When to use

- The number and order of steps depend on what is found on the way.

## When not to use

- The steps are known. Write a workflow: cheaper, faster and easier to test.
- Errors cannot be detected or undone.

## Prerequisites

- Tools with narrow permissions, and a way to check success that does not depend on the model's own opinion.

## Core principles

- Climb only as far as needed: one call, a fixed chain, routing, parallel calls, then an agent.
- Tools are the user interface of the agent. Most failures are unclear tools.
- Autonomy grows with evidence, not with enthusiasm.

## Mandatory engineering rules

1. Give each tool one purpose, a clear name, typed inputs with limits, and a description that says when to use it and when not to.
2. Return short, useful results, and error messages that say how to fix the call.
3. Run every tool with the user's permissions, checked in code on each call.
4. Sort tools into read, reversible write and irreversible. Irreversible ones need approval of the exact action by a person.
5. Give writing tools an idempotency key. Agents repeat calls.
6. Limit steps, tokens, time and money per run, and stop on repeated identical calls.
7. Keep state outside the model: plan, results and approvals in a store, so that a run can be resumed.
8. Verify the outcome with tests, queries or rules. "Done" from the model is a claim.
9. Record each step with input, output, tokens and decision.
10. Use several agents only for work that splits into independent parts, or for a check by fresh eyes. Give each a full written brief.
11. Design the handover to a person: what was done, what is open, what is recommended.

## Recommended implementation patterns

- Orchestrator and workers for research over many sources.
- Generator and reviewer with a fixed list of criteria and at most two or three rounds.
- Plan first, let a person approve the plan, then carry it out.
- A dry-run mode for each writing tool.

## Project structure

```
agent/
├── AgentLoop.java         # limits, state, stop conditions
├── tools/                 # one class per tool, with its policy
├── approval/
└── evals/tasks.jsonl
```

## Naming conventions

- Tool names are `verb_object`: `search_orders`, `create_refund_draft`.

## Security requirements

- An agent that reads untrusted content, sees private data and can send data out can be turned against you. Remove one of the three.
- Run generated code in a sandbox without credentials and with a network allowlist.
- Keep secrets in the tool's process. The model never sees them.

## Performance considerations

- Each step sends the whole history again. Trim tool results, and cache the prefix.
- Run independent tool calls in parallel.

## Testing requirements

- Evaluate complete tasks by their end state, several runs each.
- Test tools alone like any API, including misuse.
- Inject failures: tool timeouts, empty results, contradictory data.

## Anti-patterns

- Thirty overlapping tools.
- One `run_sql` or `http_request` tool with full rights.
- Agents that talk to each other without a limit.
- Approval prompts so frequent that people click without reading.

## Code examples

- [`examples/AgentLoop.java`](examples/AgentLoop.java): A loop with hard limits, loop detection and approval outside the model.

## Implementation checklist

- [ ] A fixed workflow was considered and rejected for a written reason.
- [ ] Each tool has limits, a risk class and a permission check.
- [ ] Steps, time and cost are capped.
- [ ] Irreversible actions wait for a person.
- [ ] Success is verified outside the model.

## Definition of Done

- Every run can be replayed from its record.
- The success rate on the task set is known, and failures end safely.

## References

- [Anthropic: building effective agents](https://www.anthropic.com/engineering/building-effective-agents)
- [Anthropic: writing tools for agents](https://www.anthropic.com/engineering/writing-tools-for-agents)
- [LangGraph documentation](https://docs.langchain.com/oss/python/langgraph/overview)
