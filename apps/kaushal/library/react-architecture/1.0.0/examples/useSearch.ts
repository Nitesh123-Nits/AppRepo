import { useEffect, useState } from "react";

export type SearchState<T> =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; retry: () => void }
  | { status: "done"; items: T[] };

/** In an application, prefer a data library that also caches. This shows what it must do for you. */
export function useSearch<T>(query: string, search: (query: string, signal: AbortSignal) => Promise<T[]>): SearchState<T> {
  const trimmed = query.trim(); // derived while rendering, not stored
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; items?: T[]; failed?: boolean }>({ key: "" });
  const key = `${trimmed}#${attempt}`;

  useEffect(() => {
    if (!trimmed) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      search(trimmed, controller.signal).then(
        (items) => { if (!controller.signal.aborted) setResult({ key, items }); },
        () => { if (!controller.signal.aborted) setResult({ key, failed: true }); },
      );
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [trimmed, key, search]);

  if (!trimmed) return { status: "idle" };
  if (result.key !== key) return { status: "loading" }; // the answer on hand belongs to an older query
  if (result.failed) return { status: "error", retry: () => setAttempt((n) => n + 1) };
  return { status: "done", items: result.items ?? [] };
}
