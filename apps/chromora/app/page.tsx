import Link from "next/link";
import { ArrowRight, Wand2, Contrast, ImageIcon, LayoutTemplate, Layers, Download } from "lucide-react";
import HeroSection from "@/components/HeroSection";
import CategoryCard from "@/components/CategoryCard";
import TrendingStrip from "@/components/TrendingStrip";
import { PaletteCard } from "@/components/PaletteCard";
import { CATEGORIES, getPalette } from "@/lib/palettes";

const FEATURED = ["c-indigo-studio", "c-black-gold", "c-70s-sunset", "c-sea-glass", "c-terracotta-sun", "c-neon-horizon"].map((i) => getPalette(i)!);
const TOOLS = [
  { href: "/generate", icon: Wand2, title: "Harmony Generator", body: "15 generation modes, locking, undo/redo and keyboard control. Space to roll." },
  { href: "/tools/contrast-checker", icon: Contrast, title: "Accessibility Checker", body: "Real WCAG ratios for body text, headings, buttons and icons — with fixes." },
  { href: "/preview", icon: LayoutTemplate, title: "Live Design Preview", body: "Drop any palette into 8 templates: landing page, dashboard, mobile, poster…" },
  { href: "/tools/image-to-palette", icon: ImageIcon, title: "Image to Palette", body: "Extract dominant colors and proportions from any photo, locally." },
  { href: "/gradients", icon: Layers, title: "Gradient Studio", body: "Linear, radial and conic gradients with CSS output and PNG export." },
  { href: "/explore", icon: Download, title: "Developer Exports", body: "CSS vars, SCSS, Tailwind, JSON, JS, plus PNG, SVG and PDF files." },
];
export default function Home() {
  return (
    <>
      <HeroSection />
      <section className="mx-auto max-w-[1320px] px-4 py-8 sm:px-6">
        <div className="mb-7 flex items-end justify-between gap-4"><div><p className="label">Trending now</p><h2 className="h-display mt-1.5 text-3xl font-medium sm:text-4xl">Palettes people are copying</h2></div><Link href="/trending" className="btn-ghost hidden sm:inline-flex">See all trending <ArrowRight size={14} /></Link></div>
        <TrendingStrip count={6} />
      </section>
      <section className="mx-auto max-w-[1320px] px-4 py-16 sm:px-6">
        <div className="mb-7"><p className="label">Browse by style</p><h2 className="h-display mt-1.5 text-3xl font-medium sm:text-4xl">Eighteen worlds of color</h2></div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">{CATEGORIES.map((c, i) => <CategoryCard key={c.id} cat={c} i={i} />)}</div>
      </section>
      <section className="mx-auto max-w-[1320px] px-4 py-8 sm:px-6">
        <div className="mb-7 flex items-end justify-between gap-4"><div><p className="label">Editor’s picks</p><h2 className="h-display mt-1.5 text-3xl font-medium sm:text-4xl">Featured combinations</h2></div><Link href="/explore" className="btn-ghost hidden sm:inline-flex">Explore all <ArrowRight size={14} /></Link></div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{FEATURED.map((p) => <PaletteCard key={p.id} palette={p} />)}</div>
      </section>
      <section className="mx-auto max-w-[1320px] px-4 py-16 sm:px-6">
        <div className="mb-8 max-w-2xl"><p className="label">Built to be used</p><h2 className="h-display mt-1.5 text-3xl font-medium sm:text-4xl">Not just a gallery. A color workbench.</h2><p className="mt-3 text-muted">Every tool works in your browser, saves to your device, and exports straight into your project.</p></div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{TOOLS.map((t) => (
          <Link key={t.href} href={t.href} className="card group p-6 transition hover:-translate-y-1 hover:shadow-lift"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand/10 text-brand transition group-hover:bg-brand group-hover:text-white"><t.icon size={20} /></span><h3 className="mt-4 text-lg font-semibold">{t.title}</h3><p className="mt-1.5 text-sm leading-relaxed text-muted">{t.body}</p></Link>))}</div>
      </section>
      <section className="mx-auto max-w-[1320px] px-4 pb-8 sm:px-6">
        <div className="relative overflow-hidden rounded-xl3 bg-ink p-10 text-bg sm:p-16">
          <div className="absolute inset-0 opacity-70" style={{ background: "radial-gradient(60% 80% at 85% 20%, #635BFF88, transparent), radial-gradient(50% 70% at 10% 100%, #FF8A5B66, transparent)" }} />
          <div className="relative max-w-xl"><h2 className="h-display text-4xl font-medium sm:text-5xl">Start from one color. End with a system.</h2><p className="mt-4 text-bg/70">Pick a base, lock what you love and let the harmony engine find the rest.</p>
            <div className="mt-8 flex flex-wrap gap-3"><Link href="/generate" className="btn bg-bg text-ink hover:opacity-90 !px-6 !py-3">Open the generator</Link><Link href="/explore" className="btn border border-bg/30 !px-6 !py-3 hover:bg-bg/10">Browse palettes</Link></div></div>
        </div>
      </section>
    </>
  );
}
