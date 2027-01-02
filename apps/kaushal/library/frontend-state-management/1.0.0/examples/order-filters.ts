const STATUSES = ["pending", "paid", "cancelled"] as const;
export type Status = (typeof STATUSES)[number];
export interface OrderFilters { status: Status | null; query: string; page: number }

const isStatus = (value: string | null): value is Status => STATUSES.some((s) => s === value);

/** Anyone can edit a URL, so bad values fall back instead of breaking the page. */
export function readFilters(params: URLSearchParams): OrderFilters {
  const status = params.get("status");
  const page = Number(params.get("page"));
  return {
    status: isStatus(status) ? status : null,
    query: (params.get("q") ?? "").slice(0, 100),
    page: Number.isInteger(page) && page >= 1 && page <= 10_000 ? page : 1,
  };
}

/** Leaves out defaults, so that equal views have equal links. */
export function writeFilters(filters: OrderFilters): string {
  const params = new URLSearchParams();
  if (filters.status) params.set("status", filters.status);
  if (filters.query) params.set("q", filters.query);
  if (filters.page > 1) params.set("page", String(filters.page));
  return params.toString();
}

/** Changing what is searched returns to the first page. */
export function changeFilters(current: OrderFilters, change: Partial<Omit<OrderFilters, "page">>): OrderFilters {
  return { ...current, ...change, page: 1 };
}

/** Every input that changes the answer is part of the key. */
export const ordersKey = (userId: string, filters: OrderFilters) => ["orders", userId, "list", filters] as const;
