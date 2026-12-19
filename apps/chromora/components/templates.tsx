"use client";
import { Bell, Search, Home, User, ShoppingBag, Heart, Star, BarChart3, Users, Settings, CreditCard, ArrowUpRight, Check, Layers, Zap, Shield } from "lucide-react";
import type { Roles } from "@/lib/harmony";
import { mix, readableOn } from "@/lib/color";

export type Theme = Roles & { surface: string; muted: string; line: string; onPrimary: string; onAccent: string; onSecondary: string };
export function makeTheme(r: Roles): Theme {
  return { ...r, surface: mix(r.background, r.text, 0.05), muted: mix(r.text, r.background, 0.45), line: mix(r.background, r.text, 0.14), onPrimary: readableOn(r.primary), onAccent: readableOn(r.accent), onSecondary: readableOn(r.secondary) };
}
const S = (t: Theme) => ({ background: t.background, color: t.text } as React.CSSProperties);
const Btn = ({ t, kind = "primary", children }: { t: Theme; kind?: "primary" | "accent" | "ghost"; children: React.ReactNode }) => (
  <span className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold sm:text-sm" style={kind === "primary" ? { background: t.primary, color: t.onPrimary } : kind === "accent" ? { background: t.accent, color: t.onAccent } : { border: `1.5px solid ${t.line}`, color: t.text }}>{children}</span>
);

export function Landing({ t }: { t: Theme }) {
  return (
    <div className="min-h-[560px] overflow-hidden" style={S(t)}>
      <div className="flex items-center justify-between px-6 py-4 sm:px-10"><span className="flex items-center gap-2 font-bold"><span className="h-6 w-6 rounded-lg" style={{ background: t.primary }} />Lumen</span><span className="hidden gap-6 text-sm sm:flex" style={{ color: t.muted }}><span>Product</span><span>Pricing</span><span>Docs</span></span><Btn t={t}>Get started</Btn></div>
      <div className="relative px-6 pb-12 pt-10 text-center sm:px-10 sm:pt-16">
        <div className="pointer-events-none absolute left-1/2 top-0 h-64 w-[70%] -translate-x-1/2 rounded-full opacity-40 blur-3xl" style={{ background: `linear-gradient(90deg, ${t.primary}, ${t.accent})` }} />
        <span className="relative inline-block rounded-full px-3 py-1 text-xs font-semibold" style={{ background: t.surface, color: t.primary, border: `1px solid ${t.line}` }}>New · Version 2.0 is live</span>
        <h3 className="relative mx-auto mt-5 max-w-2xl text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">Ship beautiful work, <span style={{ color: t.primary }}>faster</span>.</h3>
        <p className="relative mx-auto mt-4 max-w-md text-sm sm:text-base" style={{ color: t.muted }}>One workspace for planning, designing and launching your product with your whole team.</p>
        <div className="relative mt-7 flex justify-center gap-3"><Btn t={t}>Start free trial</Btn><Btn t={t} kind="ghost">Watch demo</Btn></div>
      </div>
      <div className="grid gap-3 px-6 pb-10 sm:grid-cols-3 sm:px-10">{[[Zap, "Instant sync", t.primary], [Shield, "Secure by default", t.secondary], [Layers, "Flexible layers", t.accent]].map(([I, l, c]) => { const Ic = I as typeof Zap; return (
        <div key={l as string} className="rounded-2xl p-4" style={{ background: t.surface, border: `1px solid ${t.line}` }}><span className="grid h-9 w-9 place-items-center rounded-xl" style={{ background: c as string, color: readableOn(c as string) }}><Ic size={17} /></span><p className="mt-3 text-sm font-semibold">{l as string}</p><p className="mt-1 text-xs" style={{ color: t.muted }}>Everything stays in step, wherever your team works.</p></div>); })}</div>
    </div>
  );
}
export function Dashboard({ t }: { t: Theme }) {
  const bars = [38, 62, 45, 78, 54, 88, 70, 95, 64, 82, 58, 90];
  return (
    <div className="grid min-h-[560px] grid-cols-[64px_1fr] sm:grid-cols-[190px_1fr]" style={S(t)}>
      <aside className="space-y-1 p-3" style={{ background: t.surface, borderRight: `1px solid ${t.line}` }}><div className="mb-4 flex items-center gap-2 px-2 font-bold"><span className="h-6 w-6 rounded-lg" style={{ background: t.primary }} /><span className="hidden sm:inline">Pulse</span></div>
        {[[Home, "Overview", true], [BarChart3, "Analytics"], [Users, "Customers"], [CreditCard, "Billing"], [Settings, "Settings"]].map(([I, l, on]) => { const Ic = I as typeof Home; return <div key={l as string} className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm" style={on ? { background: t.primary, color: t.onPrimary } : { color: t.muted }}><Ic size={16} /><span className="hidden sm:inline">{l as string}</span></div>; })}</aside>
      <div className="min-w-0 p-4 sm:p-6">
        <div className="mb-5 flex items-center justify-between"><div><p className="text-lg font-bold sm:text-xl">Good morning, Sam</p><p className="text-xs" style={{ color: t.muted }}>Here’s what’s happening today.</p></div><div className="flex items-center gap-2"><span className="grid h-9 w-9 place-items-center rounded-full" style={{ background: t.surface, border: `1px solid ${t.line}` }}><Bell size={15} /></span><span className="h-9 w-9 rounded-full" style={{ background: t.accent }} /></div></div>
        <div className="grid gap-3 sm:grid-cols-3">{[["Revenue", "$48.2k", "+12.4%", t.primary], ["Active users", "9,310", "+4.1%", t.secondary], ["Conversion", "3.8%", "+0.6%", t.accent]].map(([l, v, d, c]) => (
          <div key={l} className="rounded-2xl p-4" style={{ background: t.surface, border: `1px solid ${t.line}` }}><div className="flex items-center justify-between text-xs" style={{ color: t.muted }}>{l}<span className="h-2 w-2 rounded-full" style={{ background: c }} /></div><p className="mt-1.5 text-2xl font-bold">{v}</p><p className="text-xs font-semibold" style={{ color: t.primary }}>{d} <span style={{ color: t.muted }} className="font-normal">vs last week</span></p></div>))}</div>
        <div className="mt-3 grid gap-3 lg:grid-cols-[1.6fr_1fr]"><div className="rounded-2xl p-4" style={{ background: t.surface, border: `1px solid ${t.line}` }}><p className="text-sm font-semibold">Weekly traffic</p><div className="mt-4 flex h-36 items-end gap-1.5">{bars.map((b, i) => <span key={i} className="flex-1 rounded-t-md" style={{ height: `${b}%`, background: i === 7 ? t.accent : t.primary, opacity: i === 7 ? 1 : 0.35 + b / 160 }} />)}</div></div>
          <div className="rounded-2xl p-4" style={{ background: t.surface, border: `1px solid ${t.line}` }}><p className="text-sm font-semibold">Recent orders</p><div className="mt-3 space-y-2.5">{["Ava Chen", "Noah Patel", "Mia Ruiz"].map((n, i) => <div key={n} className="flex items-center gap-2.5 text-xs"><span className="h-7 w-7 rounded-full" style={{ background: [t.primary, t.secondary, t.accent][i] }} /><span className="flex-1 font-medium">{n}</span><span className="rounded-full px-2 py-0.5 font-semibold" style={{ background: t.background, color: t.primary }}>${(120 + i * 47)}.00</span></div>)}</div></div></div>
      </div>
    </div>
  );
}
export function Mobile({ t }: { t: Theme }) {
  return (
    <div className="grid min-h-[560px] place-items-center p-6" style={{ background: t.surface }}>
      <div className="relative w-[270px] overflow-hidden rounded-[2.4rem] border-[7px] shadow-2xl" style={{ borderColor: t.text, background: t.background, color: t.text }}>
        <div className="mx-auto mt-2 h-5 w-24 rounded-full" style={{ background: t.text }} />
        <div className="px-4 pb-3 pt-3"><div className="flex items-center justify-between"><div><p className="text-xs" style={{ color: t.muted }}>Welcome back</p><p className="text-lg font-bold">Your plan</p></div><span className="h-9 w-9 rounded-full" style={{ background: t.accent }} /></div>
          <div className="mt-3 rounded-3xl p-4" style={{ background: `linear-gradient(135deg, ${t.primary}, ${t.secondary})`, color: t.onPrimary }}><p className="text-xs opacity-80">Today’s progress</p><p className="text-3xl font-bold">72%</p><div className="mt-2 h-2 overflow-hidden rounded-full bg-white/30"><div className="h-full w-[72%] rounded-full bg-white" /></div></div>
          <p className="mb-2 mt-4 text-sm font-semibold">Up next</p>{["Morning run", "Team sync", "Read 20 pages"].map((n, i) => <div key={n} className="mb-2 flex items-center gap-3 rounded-2xl p-2.5" style={{ background: t.surface, border: `1px solid ${t.line}` }}><span className="grid h-9 w-9 place-items-center rounded-xl" style={{ background: [t.primary, t.accent, t.secondary][i], color: readableOn([t.primary, t.accent, t.secondary][i]) }}><Check size={15} /></span><span className="flex-1 text-xs font-medium">{n}</span><span className="text-[10px]" style={{ color: t.muted }}>{8 + i * 3}:00</span></div>)}</div>
        <div className="flex justify-around border-t py-3" style={{ borderColor: t.line, background: t.surface }}>{[Home, Search, Heart, User].map((I, i) => <I key={i} size={18} color={i === 0 ? t.primary : t.muted} />)}</div>
      </div>
    </div>
  );
}
export function Product({ t }: { t: Theme }) {
  return (
    <div className="min-h-[560px] p-5 sm:p-8" style={S(t)}>
      <div className="mb-5 flex items-center justify-between text-sm"><b className="text-lg tracking-tight">Atelier</b><span className="hidden gap-5 sm:flex" style={{ color: t.muted }}><span>Shop</span><span>Journal</span><span>About</span></span><ShoppingBag size={18} /></div>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="relative aspect-square overflow-hidden rounded-3xl" style={{ background: t.surface }}><div className="absolute left-[14%] top-[16%] h-[62%] w-[62%] rounded-full" style={{ background: t.primary }} /><div className="absolute bottom-[12%] right-[12%] h-[44%] w-[44%] rounded-[2rem]" style={{ background: t.accent }} /><div className="absolute left-[10%] top-[60%] h-[24%] w-[40%] rounded-full" style={{ background: t.secondary }} /></div>
        <div className="flex flex-col justify-center"><span className="w-fit rounded-full px-3 py-1 text-[11px] font-semibold" style={{ background: t.accent, color: t.onAccent }}>New season</span>
          <h3 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Orbit Ceramic Vase</h3><div className="mt-2 flex items-center gap-1 text-sm" style={{ color: t.muted }}>{[0, 1, 2, 3, 4].map((i) => <Star key={i} size={14} fill={t.accent} color={t.accent} />)} 4.9 · 218 reviews</div>
          <p className="mt-4 text-sm leading-relaxed" style={{ color: t.muted }}>Hand-thrown stoneware with a satin glaze. Each piece is slightly different, which is the point.</p>
          <p className="mt-4 text-3xl font-bold">$86 <span className="text-base font-normal line-through" style={{ color: t.muted }}>$104</span></p>
          <div className="mt-4 flex gap-2">{[t.primary, t.secondary, t.accent, t.text].map((c, i) => <span key={i} className="h-8 w-8 rounded-full" style={{ background: c, outline: i === 0 ? `2px solid ${t.text}` : "none", outlineOffset: 2 }} />)}</div>
          <div className="mt-6 flex gap-3"><span className="flex-1 rounded-full py-3 text-center text-sm font-semibold" style={{ background: t.primary, color: t.onPrimary }}>Add to cart</span><span className="grid h-11 w-11 place-items-center rounded-full" style={{ border: `1.5px solid ${t.line}` }}><Heart size={17} /></span></div></div></div>
    </div>
  );
}
export function Slide({ t }: { t: Theme }) {
  return (
    <div className="grid place-items-center p-4 sm:p-8" style={{ background: t.surface }}>
      <div className="relative grid aspect-video w-full max-w-[860px] grid-cols-[1.1fr_1fr] overflow-hidden rounded-2xl shadow-2xl" style={S(t)}>
        <div className="flex flex-col justify-between p-[6%]"><span className="text-[10px] font-bold uppercase tracking-[.2em] sm:text-xs" style={{ color: t.primary }}>Q3 Strategy Review</span>
          <div><h3 className="text-2xl font-bold leading-tight tracking-tight sm:text-5xl">Growth is up <span style={{ color: t.primary }}>38%</span></h3><p className="mt-2 max-w-xs text-[10px] sm:text-sm" style={{ color: t.muted }}>Three levers drove the quarter: onboarding, pricing and partnerships.</p></div>
          <div className="flex gap-3 text-[9px] sm:text-xs">{[["Revenue", "$4.2M", t.primary], ["Retention", "94%", t.secondary]].map(([l, v, c]) => <div key={l} className="rounded-xl px-3 py-2" style={{ background: c, color: readableOn(c) }}><b className="block text-sm sm:text-xl">{v}</b>{l}</div>)}</div></div>
        <div className="relative flex items-end justify-center gap-[4%] p-[6%]" style={{ background: t.primary }}>{[40, 58, 52, 74, 96].map((h, i) => <span key={i} className="w-[14%] rounded-t-lg" style={{ height: `${h}%`, background: i === 4 ? t.accent : t.onPrimary, opacity: i === 4 ? 1 : 0.35 + i * 0.1 }} />)}<span className="absolute right-3 top-3 text-[9px] font-semibold sm:text-xs" style={{ color: t.onPrimary }}>2024 → 2025</span></div>
      </div>
    </div>
  );
}
export function Social({ t }: { t: Theme }) {
  return (
    <div className="grid place-items-center p-6" style={{ background: t.surface }}>
      <div className="w-full max-w-[420px] overflow-hidden rounded-2xl shadow-2xl" style={{ background: t.background, color: t.text, border: `1px solid ${t.line}` }}>
        <div className="flex items-center gap-2.5 p-3"><span className="h-8 w-8 rounded-full" style={{ background: t.primary }} /><div className="text-xs leading-tight"><b>studio.mono</b><p style={{ color: t.muted }}>Sponsored</p></div></div>
        <div className="relative aspect-square overflow-hidden p-[8%]" style={{ background: t.primary, color: t.onPrimary }}>
          <div className="absolute -right-[12%] -top-[12%] h-[56%] w-[56%] rounded-full" style={{ background: t.accent }} /><div className="absolute -bottom-[10%] left-[8%] h-[36%] w-[60%] rounded-full" style={{ background: t.secondary }} />
          <div className="relative flex h-full flex-col justify-between"><span className="w-fit rounded-full px-3 py-1 text-[11px] font-bold" style={{ background: t.background, color: t.text }}>SUMMER DROP</span><div><p className="text-5xl font-black leading-[0.95] tracking-tight">Make it<br />pop.</p><p className="mt-2 text-xs font-medium opacity-90">Up to 40% off · this week only</p></div></div></div>
        <div className="flex items-center gap-4 p-3"><Heart size={20} /><Search size={20} /><ArrowUpRight size={20} /><span className="ml-auto text-xs font-semibold" style={{ color: t.primary }}>Shop now</span></div>
      </div>
    </div>
  );
}
export function Poster({ t }: { t: Theme }) {
  return (
    <div className="grid place-items-center p-6" style={{ background: t.surface }}>
      <div className="relative aspect-[3/4] w-full max-w-[400px] overflow-hidden shadow-2xl" style={{ background: t.background, color: t.text }}>
        <div className="absolute inset-x-0 top-0 h-[52%]" style={{ background: t.primary }} /><div className="absolute left-[-10%] top-[22%] h-[44%] w-[70%] rounded-full" style={{ background: t.accent }} /><div className="absolute right-[-8%] top-[8%] h-[34%] w-[38%] rounded-full" style={{ background: t.secondary }} />
        <div className="absolute bottom-0 inset-x-0 p-[8%]"><p className="text-[10px] font-bold uppercase tracking-[.3em]" style={{ color: t.primary }}>Live · Open Air</p><p className="mt-1 text-[3.1rem] font-black uppercase leading-[0.9] tracking-tight">Color<br />Fest</p><div className="mt-3 flex justify-between border-t-2 pt-2 text-[11px] font-semibold" style={{ borderColor: t.text }}><span>JUN 14–16</span><span>HARBOR PARK</span></div></div>
      </div>
    </div>
  );
}
export function Brand({ t }: { t: Theme }) {
  const cols = [t.primary, t.secondary, t.accent, t.background, t.text];
  return (
    <div className="grid min-h-[560px] gap-3 p-4 sm:grid-cols-6 sm:grid-rows-[1.2fr_1fr_1fr] sm:p-6" style={{ background: t.surface }}>
      <div className="grid place-items-center rounded-3xl p-6 sm:col-span-3 sm:row-span-2" style={{ background: t.primary, color: t.onPrimary }}><div className="text-center"><div className="mx-auto mb-3 grid h-20 w-20 place-items-center rounded-[1.6rem]" style={{ background: t.onPrimary, color: t.primary }}><span className="text-4xl font-black">N</span></div><p className="text-3xl font-bold tracking-tight">Nimbus</p><p className="text-xs opacity-80">Brand identity · 2025</p></div></div>
      <div className="flex flex-col justify-between rounded-3xl p-5 sm:col-span-3" style={{ background: t.background, color: t.text }}><p className="text-[10px] font-bold uppercase tracking-[.2em]" style={{ color: t.muted }}>Typography</p><div><p className="text-5xl font-bold tracking-tight">Aa</p><p className="text-xs" style={{ color: t.muted }}>Headline — Bold · Body — Regular</p></div></div>
      <div className="flex overflow-hidden rounded-3xl sm:col-span-3">{cols.map((c, i) => <div key={i} className="flex flex-1 items-end p-2 text-[9px] font-semibold" style={{ background: c, color: readableOn(c) }}>{c.slice(1)}</div>)}</div>
      <div className="rounded-3xl p-4 sm:col-span-2" style={{ background: t.accent, color: t.onAccent }}><p className="text-[10px] font-bold uppercase tracking-widest opacity-80">Business card</p><p className="mt-5 text-lg font-bold">Riley Moss</p><p className="text-xs opacity-80">Creative Director</p></div>
      <div className="grid place-items-center rounded-3xl sm:col-span-1" style={{ background: t.background }}><span className="grid h-16 w-16 place-items-center rounded-[1.4rem] text-2xl font-black" style={{ background: `linear-gradient(135deg, ${t.primary}, ${t.accent})`, color: t.onPrimary }}>N</span></div>
      <div className="rounded-3xl p-4 sm:col-span-3" style={{ background: t.text, color: t.background }}><p className="text-[10px] font-bold uppercase tracking-[.2em] opacity-70">Voice</p><p className="mt-1.5 text-xl font-semibold leading-snug">Clear, warm and quietly confident.</p></div>
    </div>
  );
}
export const TEMPLATES = [
  { id: "landing", name: "Landing page", C: Landing }, { id: "dashboard", name: "SaaS dashboard", C: Dashboard }, { id: "mobile", name: "Mobile app", C: Mobile }, { id: "product", name: "E-commerce product", C: Product },
  { id: "slide", name: "Presentation slide", C: Slide }, { id: "social", name: "Social post", C: Social }, { id: "poster", name: "Poster", C: Poster }, { id: "brand", name: "Brand board", C: Brand },
] as const;
