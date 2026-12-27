"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bookmark, BookOpen, FlaskConical, Home, Menu, Moon, Search, Sun, UserRound, X } from "lucide-react";
import Logo from "@/components/Logo";
import SearchDialog from "@/components/SearchDialog";
import { NAV } from "@/lib/categories";
import { useStore } from "@/lib/store";

export default function Header() {
  const path = usePathname(), [menu, setMenu] = useState(false), [find, setFind] = useState(false);
  const theme = useStore((s) => s.theme), setTheme = useStore((s) => s.setTheme);
  const active = (h: string) => (h === "/" ? path === "/" : path.startsWith(h));
  useEffect(() => { setMenu(false); setFind(false); }, [path]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName); if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) { e.preventDefault(); setFind(true); } if (e.key === "Escape") setMenu(false); };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, []);
  useEffect(() => { document.body.style.overflow = menu ? "hidden" : ""; return () => { document.body.style.overflow = ""; }; }, [menu]);
  const icon = "grid h-11 w-11 place-items-center rounded-md text-muted transition-colors hover:bg-raised hover:text-ink";
  const Tab = ({ href, label, Icon }: { href: string; label: string; Icon: typeof Home }) => (
    <Link href={href} aria-current={active(href) ? "page" : undefined} className="flex min-h-[58px] flex-1 flex-col items-center justify-center gap-0.5 text-[.75rem] text-muted aria-[current=page]:text-gold"><Icon size={21} strokeWidth={1.8} />{label}</Link>
  );
  return (
    <>
      <header className="sticky top-0 z-50 border-b border-line/60 bg-bg/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="wrap flex h-16 items-center gap-3">
          <Link href="/" className="flex items-center gap-2.5 font-display text-[1.35rem]" aria-label="Penumbra home"><Logo />Penumbra</Link>
          <nav aria-label="Main" className="mx-auto hidden items-center xl:flex">
            {NAV.slice(1).map((n) => <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined} className="rounded-md px-2.5 py-2 text-[.95rem] text-muted transition-colors hover:text-ink aria-[current=page]:text-gold">{n.short ?? n.label}</Link>)}
          </nav>
          <div className="ml-auto flex items-center xl:ml-0">
            <button className={icon} onClick={() => setFind(true)} aria-label="Search"><Search size={20} /></button>
            <button className={icon} onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label={theme === "dark" ? "Switch to light reading" : "Switch to dark reading"}>{theme === "dark" ? <Sun size={20} /> : <Moon size={20} />}</button>
            <Link href="/you/" className={`${icon} hidden lg:grid`} aria-label="Your library"><UserRound size={20} /></Link>
            <button className={`${icon} xl:hidden`} onClick={() => setMenu(!menu)} aria-expanded={menu} aria-controls="menu" aria-label={menu ? "Close menu" : "Open menu"}>{menu ? <X size={22} /> : <Menu size={22} />}</button>
          </div>
        </div>
      </header>
      {menu && (
        <nav id="menu" aria-label="All sections" className="fixed inset-x-0 bottom-0 top-[calc(4rem+env(safe-area-inset-top))] z-40 overflow-y-auto bg-bg pb-28 xl:hidden">
          <ul className="wrap divide-y divide-line/60 py-3">
            {[...NAV, { href: "/paths/", label: "Learning paths" }, { href: "/you/", label: "Your library" }, { href: "/about/", label: "How we handle evidence" }].map((n) => <li key={n.href}><Link href={n.href} onClick={() => setMenu(false)} aria-current={active(n.href) ? "page" : undefined} className="block py-3.5 font-display text-[1.45rem] aria-[current=page]:text-gold">{n.label}</Link></li>)}
          </ul>
        </nav>
      )}
      <nav aria-label="Quick access" className="fixed inset-x-0 bottom-0 z-50 flex border-t border-line/70 bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
        <Tab href="/" label="Home" Icon={Home} /><Tab href="/library/" label="Library" Icon={BookOpen} /><Tab href="/lab/" label="Tests" Icon={FlaskConical} /><Tab href="/you/" label="Saved" Icon={Bookmark} />
      </nav>
      {find && <SearchDialog onClose={() => setFind(false)} />}
    </>
  );
}
