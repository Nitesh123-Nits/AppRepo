import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

interface Order { id: string; status: string; totalMinor: number; currency: string; placedAt: string }
/** Calls the real API as the configured user, so the API enforces who may see what. */
interface OrdersApi { search(query: { status?: string; limit: number; cursor?: string }): Promise<{ orders: Order[]; nextCursor?: string }> }

export function createServer(api: OrdersApi): McpServer {
  const server = new McpServer({ name: "shop-orders", version: "1.0.0" });

  server.registerTool(
    "shop_search_orders",
    {
      title: "Search orders",
      description:
        "Lists the signed-in customer's orders, newest first. Use it to find an order id or to answer questions about " +
        "order status. It cannot change orders and cannot see other customers.",
      inputSchema: {
        status: z.enum(["PENDING", "PAID", "SHIPPED", "CANCELLED"]).optional().describe("Leave out to include every status"),
        limit: z.number().int().min(1).max(50).default(10),
        cursor: z.string().max(200).optional().describe("next_cursor from the previous call"),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ status, limit, cursor }) => {
      try {
        const page = await api.search({ status, limit, cursor });
        if (page.orders.length === 0) return { content: [{ type: "text", text: "No orders match. Try without the status filter." }] };
        const lines = page.orders.map((o) => `${o.id} | ${o.status} | ${(o.totalMinor / 100).toFixed(2)} ${o.currency} | ${o.placedAt}`);
        if (page.nextCursor) lines.push(`More orders exist. next_cursor: ${page.nextCursor}`);
        return { content: [{ type: "text", text: lines.join("\n") }] };
      } catch (error) {
        console.error("search failed", error); // stderr: stdout belongs to the protocol
        return { isError: true, content: [{ type: "text", text: "The order service did not answer. Try once more, then tell the user." }] };
      }
    },
  );
  return server;
}

export async function main(api: OrdersApi): Promise<void> {
  await createServer(api).connect(new StdioServerTransport());
}
