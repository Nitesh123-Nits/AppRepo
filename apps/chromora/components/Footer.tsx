import Link from "next/link";
import { Logo } from "./Nav";
export default function Footer() {
  const cols = [
    ["Discover", [["Explore palettes", "/explore"], ["Trending", "/trending"], ["Inspiration themes", "/inspiration"], ["Collections", "/collections"]]],
    ["Create", [["Palette generator", "/generate"], ["Gradient studio", "/gradients"], ["Image to palette", "/tools/image-to-palette"], ["Live preview", "/preview"]]],
    ["Tools", [["Contrast checker", "/tools/contrast-checker"], ["Color lookup", "/tools"], ["About Chromora", "/about"]]],
  ] as const;
  return (
    <footer className="mt-24 border-t border-line">
      <div className="mx-auto grid max-w-[1320px] gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div><Logo /><p className="mt-4 max-w-xs text-sm text-muted">A palette platform for designers and developers. Discover, generate, check and export colors that work together.</p></div>
        {cols.map(([t, ls]) => <div key={t}><p className="label mb-3">{t}</p><ul className="space-y-2 text-sm">{ls.map(([l, h]) => <li key={h}><Link href={h} className="text-muted transition hover:text-ink">{l}</Link></li>)}</ul></div>)}
      </div>
      <div className="border-t border-line py-5 text-center text-xs text-muted">Press <kbd className="rounded bg-sunken px-1.5 py-0.5 font-mono">/</kbd> to search anywhere · Your data stays in your browser</div>
    </footer>
  );
}
