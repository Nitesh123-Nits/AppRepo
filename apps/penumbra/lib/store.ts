"use client";
// All personal state. Stored on the device; synced to the optional server when the reader signs in (lib/api.ts).
import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface Session { url: string; token: string; email: string; role: "READER" | "EDITOR" }
export interface Library { bookmarks: string[]; read: Record<string, number>; recent: string[]; boxes: Record<string, { box: number; due: number }>; results: Record<string, { score: string; at: number }>; days: string[]; done: string[] }
interface State extends Library {
  theme: "dark" | "light"; depth: "quick" | "deep"; session: Session | null; toast: string; ready: boolean;
  setTheme: (t: State["theme"]) => void; setDepth: (d: State["depth"]) => void; setSession: (s: Session | null) => void; say: (m: string) => void;
  toggleSave: (slug: string, title: string) => void; visit: (slug: string) => void; markRead: (slug: string, on: boolean) => void;
  grade: (id: string, knew: boolean) => void; result: (id: string, score: string) => void; doDay: (day: string) => void; merge: (l: Partial<Library>) => void; reset: () => void;
}
const empty: Library = { bookmarks: [], read: {}, recent: [], boxes: {}, results: {}, days: [], done: [] };
const DAY = 86_400_000, GAPS = [0, 1, 3, 7, 16, 35];
let timer: ReturnType<typeof setTimeout> | undefined;

export const useStore = create<State>()(persist((set, get) => ({
  ...empty, theme: "dark", depth: "deep", session: null, toast: "", ready: false,
  setTheme: (theme) => set({ theme }), setDepth: (depth) => set({ depth }), setSession: (session) => set({ session }),
  say: (toast) => { clearTimeout(timer); set({ toast }); timer = setTimeout(() => set({ toast: "" }), 2600); },
  toggleSave: (slug, title) => { const on = get().bookmarks.includes(slug); set({ bookmarks: on ? get().bookmarks.filter((x) => x !== slug) : [slug, ...get().bookmarks] }); get().say(on ? `Removed ${title} from your reading list` : `Saved ${title} to your reading list`); },
  visit: (slug) => set({ recent: [slug, ...get().recent.filter((x) => x !== slug)].slice(0, 12) }),
  markRead: (slug, on) => { const read = { ...get().read }; if (on) read[slug] = Date.now(); else delete read[slug]; set({ read }); },
  grade: (id, knew) => { const box = knew ? Math.min(5, (get().boxes[id]?.box ?? 0) + 1) : 0; set({ boxes: { ...get().boxes, [id]: { box, due: Date.now() + GAPS[box] * DAY } } }); },
  result: (id, score) => set({ results: { ...get().results, [id]: { score, at: Date.now() } } }),
  doDay: (day) => { if (!get().days.includes(day)) set({ days: [...get().days, day].slice(-400) }); },
  merge: (l) => set(mergeLibrary(get(), l)),
  reset: () => set({ ...empty }),
}), { name: "penumbra-v1", skipHydration: true, partialize: ({ toast: _t, ready: _r, ...s }) => s as State }));

/** Union of two devices' libraries: nothing is ever lost, the newer record wins. */
export function mergeLibrary(a: Library, b: Partial<Library>): Library {
  const uniq = (x: string[], y: string[] = []) => [...new Set([...x, ...y])];
  const newer = <T,>(x: Record<string, T>, y: Record<string, T> = {}, at: (v: T) => number) => { const o = { ...x }; for (const k in y) if (!o[k] || at(y[k]) > at(o[k])) o[k] = y[k]; return o; };
  return { bookmarks: uniq(a.bookmarks, b.bookmarks), recent: uniq(a.recent, b.recent).slice(0, 12), read: newer(a.read, b.read, (v) => v), boxes: newer(a.boxes, b.boxes, (v) => v.due), results: newer(a.results, b.results, (v) => v.at), days: uniq(a.days, b.days).sort(), done: uniq(a.done, b.done) };
}
export const pickLibrary = (s: Library): Library => ({ bookmarks: s.bookmarks, read: s.read, recent: s.recent, boxes: s.boxes, results: s.results, days: s.days, done: s.done });
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const dayNumber = (d = new Date()) => Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / DAY);
export function streak(days: string[]) { let n = 0; const d = new Date(); if (!days.includes(today(d))) d.setDate(d.getDate() - 1); while (days.includes(today(d))) { n++; d.setDate(d.getDate() - 1); } return n; }
