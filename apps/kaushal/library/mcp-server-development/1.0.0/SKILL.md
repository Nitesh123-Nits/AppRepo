---
name: mcp-server-development
description: "Builds and reviews Model Context Protocol (MCP) servers - tools, resources, prompts, input schemas, annotations, transports, authorization and testing. Use when exposing an API or data source to Claude, Copilot, Cursor or other MCP clients, or connecting an application to MCP servers."
license: MIT
metadata:
  author: nitesh-kumar-sah
  version: "1.0.0"
---

# MCP Server Development

## Purpose

Give AI applications safe and understandable access to your system through one standard protocol.

## Scope

Covers servers, and the trust decisions a client makes. Agent loops are in agent-workflows.

## When to use

- Several AI clients should use the same system.
- Turning an internal API into tools.

## When not to use

- One application calls one API. Use ordinary tool calling in that application.

## Prerequisites

- The current MCP specification and the official SDK for your language. The protocol is revised by date, so check the version your clients support.

## Core principles

- Design for tasks, not for endpoints. Ten good tools beat eighty mirrored routes.
- The caller is a model. Names, descriptions and errors are its only documentation.
- The server enforces permissions. The client and the model cannot.

## Mandatory engineering rules

1. Use the official SDK. Do not write the protocol by hand.
2. Use `stdio` for local servers and Streamable HTTP for remote ones. Write logs to stderr with `stdio`, because stdout carries the protocol.
3. Describe each tool: what it does, when to use it, what it returns, and its limits.
4. Validate inputs with a strict schema with maximum lengths, enums and defaults.
5. Return compact results with ids for follow-up calls. Page long lists, and say when something was cut.
6. Return tool failures as results with `isError: true` and advice. Keep protocol errors for protocol problems.
7. Set annotations (`readOnlyHint`, `destructiveHint`, `idempotentHint`), and remember that clients treat them as hints only.
8. Protect remote servers with OAuth 2.1 as the specification describes, and check that tokens were issued for your server.
9. Never pass the client's token on to another API. Obtain your own token for that.
10. Check the `Origin` header, and bind local HTTP servers to `127.0.0.1`.
11. Act as the signed-in user with the least scope. Log who called what.
12. Treat text from your data as untrusted, and mark where it comes from.

## Recommended implementation patterns

- Resources for content that the application selects, tools for actions that the model selects, prompts for templates that the user selects.
- Split a risky action in two: `draft_refund`, then `submit_refund` with the draft id.
- A `response_format` parameter with `concise` and `detailed`.

## Project structure

```
server/
├── src/index.ts        # transport and wiring
├── src/tools/orders.ts # schema, handler, text for the model
├── src/orders-client.ts
└── evals/questions.xml
```

## Naming conventions

- `snake_case` with a service prefix when names could clash: `shop_search_orders`.
- Parameters say what they expect: `order_id`, not `id`.

## Security requirements

- As a client, connect only to servers you trust. Show users the tools, and ask again when descriptions change.
- Keep credentials in the server's environment, never in tool parameters.
- Limit rate and result size per user.

## Performance considerations

- Every tool description costs context in each request. Remove tools that nobody uses.
- Set timeouts, and report progress for slow work.

## Testing requirements

- Use the MCP Inspector during development.
- Ask a real model realistic questions, and check whether it picks the right tool.
- Call each tool with another user's ids and with oversized input.

## Anti-patterns

- One tool per REST endpoint.
- Returning 5 MB of JSON.
- Accepting any valid token without checking its audience.
- `console.log` in a `stdio` server.

## Code examples

- [`examples/orders-server.ts`](examples/orders-server.ts): One read tool with a strict schema, useful errors and a server-side permission check.

## Implementation checklist

- [ ] Tools match user tasks and have limits in their schemas.
- [ ] Errors tell the model what to do next.
- [ ] Permissions are checked on the server with the user's identity.
- [ ] Tokens for other audiences are refused.
- [ ] A model chose the right tools in an evaluation.

## Definition of Done

- Two different MCP clients can use the server without extra instructions.
- No tool can reach data that the user could not reach in your product.

## References

- [Model Context Protocol specification](https://modelcontextprotocol.io/specification/latest)
- [MCP security best practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices)
- [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk)
