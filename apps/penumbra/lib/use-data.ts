"use client";
import { useEffect, useState } from "react";
import { BASE } from "@/lib/routes";
const cache = new Map<string, Promise<unknown>>();
/** Loads one of the prebuilt JSON files once per visit. null = loading, undefined = failed. */
export function useData<T>(file: "index" | "statements" | "cards", when = true): T | null | undefined {
  const [data, set] = useState<T | null | undefined>(null);
  useEffect(() => {
    if (!when) return; let live = true;
    if (!cache.has(file)) cache.set(file, fetch(`${BASE}/data/${file}.json`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }));
    cache.get(file)!.then((d) => live && set(d as T)).catch(() => { cache.delete(file); if (live) set(undefined); });
    return () => { live = false; };
  }, [file, when]);
  return data;
}
