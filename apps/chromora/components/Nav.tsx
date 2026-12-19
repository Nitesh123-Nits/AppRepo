"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Search, Heart, Moon, Sun, User, Menu, X, ChevronDown, Contrast, ImageIcon, LayoutTemplate, Pipette, Download, Upload, Trash2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { useHydrated, useKey } from "./hooks";
import { parseColor } from "@/lib/color";
import { download } from "@/lib/export";
import { paletteHref, colorHref, collectionHref, absolute } from "@/lib/routes";

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span className="flex items-center gap-2.5">
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#635BFF" /><stop offset=".55" stopColor="#FF6B9A" /><stop offset="1" stopColor="#FFB86B" /></linearGradient></defs>
        <rect x="1" y="1" width="30" height="30" rx="9" fill="url(#lg)" /><circle cx="12" cy="12" r="4.5" fill="#fff" fillOpacity=".95" /><circle cx="21" cy="17" r="4.5" fill="#fff" fillOpacity=".6" /><circle cx="13" cy="22" r="3" fill="#fff" fillOpacity=".35" /></svg>
      <span className="h-display text-[22px] font-semibold leading-none">Chromora</span>
    </span>
  );
}
const LINKS = [{ href: "/", label: "Home" }, { href: "/explore", label: "Explore" }, { href: "/generate", label: "Generate" }, { href: "/collections", label: "Collections" }, { href: "/gradients", label: "Gradients" }];
const TOOLS = [
  { href: "/tools/contrast-checker", label: "Contrast Checker", sub: "WCAG AA / AAA with fixes", icon: Contrast },
  { href: "/tools/image-to-palette", label: "Image to Palette", sub: "Extract colors locally", icon: ImageIcon },
  { href: "/preview", label: "Live Design Preview", sub: "See palettes in real layouts", icon: LayoutTemplate },
  { href: "/tools", label: "Color Lookup", sub: "Names, formats, harmonies", icon: Pipette },
];

export default function Nav() {
  const path = usePathname(); const router = useRouter();
  const theme = useStore((s) => s.theme), toggle = useStore((s) => s.toggleTheme), favCount = useStore((s) => s.favorites.length + s.favoriteColors.length);
  const hydrated = useHydrated();
  const [open, setOpen] = useState(false), [tools, setTools] = useState(false), [profile, setProfile] = useState(false), [search, setSearch] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => { const f = () => setScrolled(window.scrollY > 8); f(); window.addEventListener("scroll", f, { passive: true }); return () => window.removeEventListener("scroll", f); }, []);
  useEffect(() => { setOpen(false); setTools(false); setProfile(false); }, [path]);
  useKey((e) => { if (e.key === "/") { e.preventDefault(); setSearch(true); } }, []);
  const active = (h: string) => (h === "/" ? path === "/" : path.startsWith(h));
  const toolsActive = path.startsWith("/tools") || path.startsWith("/preview");
  return (
    <>
      <header className={`sticky top-0 z-50 transition-all ${scrolled ? "border-b border-line bg-bg/80 backdrop-blur-xl" : "border-b border-transparent"}`}>
        <div className="mx-auto flex h-16 max-w-[1320px] items-center gap-3 px-4 sm:px-6">
          <Link href="/" aria-label="Chromora home" className="mr-2 shrink-0"><Logo /></Link>
          <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Primary">
            {LINKS.map((l) => <Link key={l.href} href={l.href} className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${active(l.href) ? "bg-ink text-bg" : "text-muted hover:text-ink hover:bg-sunken"}`}>{l.label}</Link>)}
            <div className="relative" onMouseLeave={() => setTools(false)}>
              <button onClick={() => setTools(!tools)} onMouseEnter={() => setTools(true)} aria-expanded={tools} className={`flex items-center gap-1 rounded-full px-3.5 py-1.5 text-sm font-medium transition ${toolsActive ? "bg-ink text-bg" : "text-muted hover:text-ink hover:bg-sunken"}`}>Color Tools <ChevronDown size={14} className={tools ? "rotate-180 transition" : "transition"} /></button>
              <AnimatePresence>{tools && (
                <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} className="card absolute left-0 top-full w-72 p-2 shadow-lift">
                  {TOOLS.map((t) => <Link key={t.href} href={t.href} className="flex items-start gap-3 rounded-xl p-2.5 hover:bg-sunken"><t.icon size={18} className="mt-0.5 text-brand" /><span><span className="block text-sm font-medium">{t.label}</span><span className="block text-xs text-muted">{t.sub}</span></span></Link>)}
                </motion.div>)}</AnimatePresence>
            </div>
            <Link href="/inspiration" className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${active("/inspiration") || active("/trending") ? "bg-ink text-bg" : "text-muted hover:text-ink hover:bg-sunken"}`}>Inspiration</Link>
          </nav>
          <div className="ml-auto flex items-center gap-1.5">
            <button onClick={() => setSearch(true)} className="hidden items-center gap-2 rounded-full border border-line bg-surface py-1.5 pl-3 pr-2 text-sm text-muted transition hover:text-ink sm:flex" aria-label="Search"><Search size={15} /> Search colors <kbd className="rounded-md bg-sunken px-1.5 py-0.5 font-mono text-[10px]">/</kbd></button>
            <button onClick={() => setSearch(true)} className="grid h-9 w-9 place-items-center rounded-full hover:bg-sunken sm:hidden" aria-label="Search"><Search size={18} /></button>
            <Link href="/collections#favorites" className="relative grid h-9 w-9 place-items-center rounded-full hover:bg-sunken" aria-label="Favorites"><Heart size={18} />{hydrated && favCount > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-brand px-1 text-[10px] font-semibold text-white">{favCount}</span>}</Link>
            <button onClick={toggle} className="grid h-9 w-9 place-items-center rounded-full hover:bg-sunken" aria-label="Toggle theme">{hydrated && theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}</button>
            <div className="relative">
              <button onClick={() => setProfile(!profile)} className="grid h-9 w-9 place-items-center rounded-full border border-line bg-surface hover:bg-sunken" aria-label="Profile" aria-expanded={profile}><User size={17} /></button>
              <AnimatePresence>{profile && <ProfileMenu onClose={() => setProfile(false)} />}</AnimatePresence>
            </div>
            <button onClick={() => setOpen(!open)} className="grid h-9 w-9 place-items-center rounded-full hover:bg-sunken lg:hidden" aria-label="Menu">{open ? <X size={20} /> : <Menu size={20} />}</button>
          </div>
        </div>
        <AnimatePresence>{open && (
          <motion.nav initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden border-t border-line bg-bg lg:hidden" aria-label="Mobile">
            <div className="grid gap-1 p-4">
              {[...LINKS, ...TOOLS.slice(0, 3), { href: "/inspiration", label: "Inspiration" }, { href: "/trending", label: "Trending" }].map((l) => <Link key={l.href} href={l.href} className={`rounded-xl px-3 py-2.5 text-sm font-medium ${active(l.href) ? "bg-ink text-bg" : "hover:bg-sunken"}`}>{l.label}</Link>)}
            </div>
          </motion.nav>)}</AnimatePresence>
      </header>
      <SearchOverlay open={search} onClose={() => setSearch(false)} onGo={(u) => { setSearch(false); router.push(u); }} />
    </>
  );
}

function ProfileMenu({ onClose }: { onClose: () => void }) {
  const s = useStore(); const fileRef = useRef<HTMLInputElement>(null);
  const exportData = () => { const { favorites, favoriteColors, likes, custom, collections, gradients, submissions, history } = useStore.getState(); download("chromora-backup.json", JSON.stringify({ favorites, favoriteColors, likes, custom, collections, gradients, submissions, history }, null, 2), "application/json"); s.toast("Backup downloaded"); };
  const importData = async (f: File) => { try { const d = JSON.parse(await f.text()); useStore.setState({ favorites: d.favorites ?? [], favoriteColors: d.favoriteColors ?? [], likes: d.likes ?? [], custom: d.custom ?? {}, collections: d.collections ?? [], gradients: d.gradients ?? [], submissions: d.submissions ?? [], history: d.history ?? [] }); s.toast("Backup restored"); } catch { s.toast("That file is not a Chromora backup"); } };
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} className="card absolute right-0 top-full z-50 mt-2 w-72 p-3 shadow-lift">
      <div className="flex items-center gap-3 rounded-xl bg-sunken p-3"><div className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br from-brand to-brand2 text-white"><User size={18} /></div><div><p className="text-sm font-semibold">Guest</p><p className="text-xs text-muted">Everything is saved on this device</p></div></div>
      <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">{[["Palettes", s.favorites.length], ["Colors", s.favoriteColors.length], ["Collections", s.collections.length]].map(([k, v]) => <div key={k as string} className="rounded-xl border border-line py-2"><div className="text-base font-semibold">{v as number}</div><div className="text-muted">{k}</div></div>)}</div>
      <div className="mt-2 grid gap-0.5 text-sm">
        <button onClick={exportData} className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-sunken"><Download size={15} /> Download backup (JSON)</button>
        <button onClick={() => fileRef.current?.click()} className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-sunken"><Upload size={15} /> Restore backup</button>
        <button onClick={() => { if (confirm("Delete all favorites, collections and saved gradients from this device?")) { useStore.setState({ favorites: [], favoriteColors: [], likes: [], custom: {}, collections: [], gradients: [], submissions: [], history: [] }); s.toast("Local data cleared"); onClose(); } }} className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-red-500 hover:bg-sunken"><Trash2 size={15} /> Clear local data</button>
      </div>
      <input ref={fileRef} type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && importData(e.target.files[0])} />
    </motion.div>
  );
}

const EXAMPLES = ["Ocean blue", "Sunset orange", "Luxury gold", "Soft lavender", "Minimalist beige", "Forest green", "Dark purple", "Professional corporate colors", "Modern SaaS website colors", "Beautiful dashboard color combinations", "Premium presentation colors"];
export function SearchOverlay({ open, onClose, onGo }: { open: boolean; onClose: () => void; onGo: (url: string) => void }) {
  const [q, setQ] = useState(""); const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (open) { setQ(""); setTimeout(() => ref.current?.focus(), 30); } }, [open]);
  useEffect(() => { if (!open) return; const f = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f); }, [open, onClose]);
  const hex = parseColor(q);
  const submit = (v: string) => { const h = parseColor(v); onGo(v.trim() ? `/explore?q=${encodeURIComponent(v.trim())}` : "/explore"); void h; };
  return (
    <AnimatePresence>{open && (
      <motion.div className="fixed inset-0 z-[90] bg-black/40 px-4 pt-[12vh] backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <motion.div initial={{ y: -16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -10, opacity: 0 }} className="card mx-auto max-w-2xl overflow-hidden shadow-lift" role="dialog" aria-label="Search">
          <form onSubmit={(e) => { e.preventDefault(); submit(q); }} className="flex items-center gap-3 border-b border-line px-5 py-4"><Search size={18} className="text-muted" />
            <input ref={ref} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, HEX, mood, style or project…" className="w-full bg-transparent text-base outline-none placeholder:text-muted" aria-label="Search palettes" />
            {hex && <span className="h-6 w-6 shrink-0 rounded-full border border-line" style={{ background: hex }} />}
            <kbd className="rounded-md bg-sunken px-1.5 py-0.5 font-mono text-[10px] text-muted">esc</kbd></form>
          <div className="max-h-[50vh] overflow-y-auto p-3">
            {hex && <button onClick={() => onGo(colorHref(hex))} className="mb-2 flex w-full items-center gap-3 rounded-xl bg-sunken p-3 text-left hover:brightness-95"><span className="h-8 w-8 rounded-lg border border-line" style={{ background: hex }} /><span className="text-sm"><b>Open color page</b> <span className="font-mono text-muted">{hex}</span></span></button>}
            <p className="label px-2 pb-1.5 pt-1">Try searching</p>
            <div className="flex flex-wrap gap-1.5 p-1">{EXAMPLES.map((e) => <button key={e} onClick={() => submit(e)} className="chip">{e}</button>)}</div>
          </div>
        </motion.div>
      </motion.div>)}</AnimatePresence>
  );
}
