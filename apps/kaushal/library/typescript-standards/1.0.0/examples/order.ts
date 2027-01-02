import { z } from "zod";

/** The schema is the single source. The type follows from it. */
export const orderSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("pending"), id: z.string(), expiresAt: z.string() }),
  z.object({ status: z.literal("paid"), id: z.string(), receiptUrl: z.string().url() }),
  z.object({ status: z.literal("cancelled"), id: z.string(), reason: z.string() }),
]);
export type Order = z.infer<typeof orderSchema>;

export type Result<T> = { ok: true; value: T } | { ok: false; problem: "not-found" | "invalid-response" | "unavailable" };

export async function fetchOrder(id: string, http: typeof fetch = fetch): Promise<Result<Order>> {
  let response: Response;
  try {
    response = await http(`/v1/orders/${encodeURIComponent(id)}`, { signal: AbortSignal.timeout(5_000) });
  } catch {
    return { ok: false, problem: "unavailable" };
  }
  if (response.status === 404) return { ok: false, problem: "not-found" };
  if (!response.ok) return { ok: false, problem: "unavailable" };
  const body: unknown = await response.json().catch(() => null);
  const parsed = orderSchema.safeParse(body);
  return parsed.success ? { ok: true, value: parsed.data } : { ok: false, problem: "invalid-response" };
}

export function describe(order: Order): string {
  switch (order.status) {
    case "pending": return `Waiting for payment until ${order.expiresAt}`;
    case "paid": return `Paid. Receipt: ${order.receiptUrl}`;
    case "cancelled": return `Cancelled: ${order.reason}`;
    default: return order satisfies never; // a new status fails to compile here
  }
}
