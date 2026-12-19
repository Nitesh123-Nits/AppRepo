"use client";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { Palette } from "./palettes";
import type { Gradient } from "./gradient";
import type { ExportFormat, ColorCopyFormat } from "./export";

export type Collection = { id: string; name: string; paletteIds: string[]; colors: string[]; createdAt: number };
type Toast = { id: number; msg: string; swatch?: string };
type State = {
  theme: "light" | "dark";
  favorites: string[]; favoriteColors: string[]; likes: string[];
  custom: Record<string, Palette>; // metadata for non-deterministic palettes (user-named / submitted)
  collections: Collection[]; gradients: Gradient[]; submissions: string[]; history: string[];
  copyFormat: ColorCopyFormat; exportFormat: ExportFormat;
  toasts: Toast[];
  setTheme: (t: "light" | "dark") => void; toggleTheme: () => void;
  toggleFavorite: (p: Palette) => void; toggleFavColor: (hex: string) => void; toggleLike: (id: string) => void;
  addCollection: (name: string) => string; renameCollection: (id: string, name: string) => void; deleteCollection: (id: string) => void;
  toggleInCollection: (cid: string, pid: string) => void; toggleColorInCollection: (cid: string, hex: string) => void; importCollection: (c: Omit<Collection, "createdAt">) => string;
  saveGradient: (g: Gradient) => void; removeGradient: (id: string) => void;
  submitPalette: (p: Palette) => void; remember: (p: Palette) => void;
  setCopyFormat: (f: ColorCopyFormat) => void; setExportFormat: (f: ExportFormat) => void;
  toast: (msg: string, swatch?: string) => void; dismissToast: (id: number) => void;
};
let tid = 0;
const uid = () => Math.random().toString(36).slice(2, 9);
const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      theme: "light", favorites: [], favoriteColors: [], likes: [], custom: {}, collections: [], gradients: [], submissions: [], history: [],
      copyFormat: "HEX", exportFormat: "css-vars", toasts: [],
      setTheme: (theme) => set({ theme }), toggleTheme: () => set({ theme: get().theme === "light" ? "dark" : "light" }),
      toggleFavorite: (p) => {
        const had = get().favorites.includes(p.id);
        set({ favorites: toggle(get().favorites, p.id), custom: p.source === "curated" || p.source === "generated" ? get().custom : { ...get().custom, [p.id]: p } });
        get().toast(had ? "Removed from favorites" : "Saved to favorites", p.colors[2] ?? p.colors[0]);
      },
      toggleFavColor: (hex) => { const had = get().favoriteColors.includes(hex); set({ favoriteColors: toggle(get().favoriteColors, hex) }); get().toast(had ? `${hex} removed` : `${hex} saved`, hex); },
      toggleLike: (id) => set({ likes: toggle(get().likes, id) }),
      addCollection: (name) => { const id = uid(); set({ collections: [...get().collections, { id, name: name.trim() || "Untitled collection", paletteIds: [], colors: [], createdAt: Date.now() }] }); return id; },
      renameCollection: (id, name) => set({ collections: get().collections.map((c) => (c.id === id ? { ...c, name: name.trim() || c.name } : c)) }),
      deleteCollection: (id) => set({ collections: get().collections.filter((c) => c.id !== id) }),
      toggleInCollection: (cid, pid) => set({ collections: get().collections.map((c) => (c.id === cid ? { ...c, paletteIds: toggle(c.paletteIds, pid) } : c)) }),
      toggleColorInCollection: (cid, hex) => set({ collections: get().collections.map((c) => (c.id === cid ? { ...c, colors: toggle(c.colors, hex) } : c)) }),
      importCollection: (c) => { const id = uid(); set({ collections: [...get().collections, { ...c, id, createdAt: Date.now() }] }); return id; },
      saveGradient: (g) => { set({ gradients: [{ ...g, id: uid() }, ...get().gradients] }); get().toast("Gradient saved", g.stops[0]?.color); },
      removeGradient: (id) => set({ gradients: get().gradients.filter((g) => g.id !== id) }),
      submitPalette: (p) => { set({ submissions: [p.id, ...get().submissions.filter((x) => x !== p.id)], custom: { ...get().custom, [p.id]: { ...p, source: "community" } } }); get().toast("Palette published to Community", p.colors[0]); },
      remember: (p) => set({ history: [p.id, ...get().history.filter((x) => x !== p.id)].slice(0, 24), custom: p.source === "custom" ? { ...get().custom, [p.id]: p } : get().custom }),
      setCopyFormat: (copyFormat) => set({ copyFormat }), setExportFormat: (exportFormat) => set({ exportFormat }),
      toast: (msg, swatch) => { const id = ++tid; set({ toasts: [...get().toasts.slice(-2), { id, msg, swatch }] }); setTimeout(() => get().dismissToast(id), 2200); },
      dismissToast: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
    }),
    {
      name: "chromora-v1", storage: createJSONStorage(() => localStorage), skipHydration: true, version: 1,
      partialize: (s) => ({ theme: s.theme, favorites: s.favorites, favoriteColors: s.favoriteColors, likes: s.likes, custom: s.custom, collections: s.collections, gradients: s.gradients, submissions: s.submissions, history: s.history, copyFormat: s.copyFormat, exportFormat: s.exportFormat }),
    }
  )
);
