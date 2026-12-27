import Link from "next/link";
import Logo from "@/components/Logo";
import { CATEGORIES, catHref } from "@/lib/categories";
export default function Footer() {
  return (
    <footer className="mt-28 border-t border-line/60 bg-surface pb-28 pt-14 lg:pb-14">
      <div className="wrap grid gap-12 lg:grid-cols-[1.1fr_2fr]">
        <div className="max-w-sm">
          <p className="flex items-center gap-2.5 font-display text-2xl"><Logo />Penumbra</p>
          <p className="mt-4 text-muted">A penumbra is the half-shadow at the edge of an eclipse. Most human behaviour happens there, and that's where we try to look carefully.</p>
          <p className="mt-4 text-muted">This is education, not diagnosis or therapy. If you're in danger, contact your local emergency number. In India that's 112, and the women's helpline is 181.</p>
        </div>
        <div className="grid gap-x-8 gap-y-2 sm:grid-cols-3">
          {CATEGORIES.map((c) => <Link key={c.slug} href={catHref(c.slug)} className="py-1.5 text-muted hover:text-ink">{c.title}</Link>)}
          <Link href="/paths/" className="py-1.5 text-muted hover:text-ink">Learning paths</Link>
          <Link href="/about/" className="py-1.5 text-muted hover:text-ink">How we handle evidence</Link>
          <Link href="/studio/" className="py-1.5 text-muted hover:text-ink">Content studio</Link>
        </div>
      </div>
    </footer>
  );
}
