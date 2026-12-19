"use client";
import { useCallback, useEffect, useState } from "react";
import { copyText } from "@/lib/export";
import { useStore } from "@/lib/store";

export function useCopy() {
  const toast = useStore((s) => s.toast);
  return useCallback(async (text: string, label?: string, swatch?: string) => {
    const ok = await copyText(text);
    toast(ok ? `Copied ${label ?? (text.length > 28 ? "to clipboard" : text)}` : "Copy blocked by the browser", swatch);
    return ok;
  }, [toast]);
}
export function useHydrated() { const [h, setH] = useState(false); useEffect(() => setH(true), []); return h; }
export function useDebounced<T>(v: T, ms = 200) { const [d, setD] = useState(v); useEffect(() => { const t = setTimeout(() => setD(v), ms); return () => clearTimeout(t); }, [v, ms]); return d; }
export function useKey(handler: (e: KeyboardEvent) => void, deps: unknown[] = []) {
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      handler(e);
    };
    window.addEventListener("keydown", fn); return () => window.removeEventListener("keydown", fn);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
