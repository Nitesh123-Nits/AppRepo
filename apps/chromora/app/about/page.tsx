import Link from "next/link";
import type { Metadata } from "next";
export const metadata: Metadata = { title: "About", description: "How Chromora works: the harmony engine, accessibility math, and local-first architecture." };
const SECTIONS = [
  ["A library that never ends", "A hand-curated core of 100+ palettes across 18 styles, extended by a deterministic harmony engine. Palette #4,812 of “Luxury” is the same for everyone, always — so it can be linked, saved and shared without a database."],
  ["Harmony, not randomness", "Generated palettes are built from hue relationships (complementary, triadic, split, tetradic and more), shaped by lightness ladders, then scored for perceptual separation in CIE Lab, lightness range and spread. Weak candidates are discarded before you see them."],
  ["Honest accessibility", "Contrast ratios use the WCAG 2.x relative-luminance formula with exact sRGB linearization. Suggested fixes search for the nearest lightness that actually reaches 4.5:1 or 7:1 — they’re computed, not guessed."],
  ["Local-first by design", "Favorites, collections, gradients and settings live in your browser. Image extraction runs on a canvas on your device. Back everything up from the profile menu."],
] as const;
export default function Page() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <p className="label">About</p><h1 className="h-display mt-1.5 text-5xl font-medium">Color, treated as a craft and a tool.</h1>
      <p className="mt-5 text-lg leading-relaxed text-muted">Chromora is a palette platform for people who ship: designers choosing a mood, developers who need the variables, marketers who need something on-brand by Friday.</p>
      <div className="mt-12 space-y-8">{SECTIONS.map(([t, b]) => <section key={t}><h2 className="text-xl font-semibold">{t}</h2><p className="mt-2 leading-relaxed text-muted">{b}</p></section>)}</div>
      <div className="card mt-12 p-6"><h2 className="font-semibold">Roadmap</h2><ul className="mt-3 space-y-2 text-sm text-muted"><li><b className="text-ink">Now:</b> explorer, generator, gradients, detail pages, contrast checker, image extraction, live previews, collections, exports, community submissions (device-local).</li><li><b className="text-ink">Next:</b> Google and email accounts, Postgres/Prisma persistence, Redis-cached trending, cross-device community — the data layer is already isolated behind one store module.</li></ul></div>
      <div className="mt-10 flex gap-3"><Link href="/explore" className="btn-primary">Explore palettes</Link><Link href="/generate" className="btn-ghost">Open generator</Link></div>
    </div>
  );
}
