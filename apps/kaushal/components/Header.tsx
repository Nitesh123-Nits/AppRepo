"use client";
import { Menu, Moon, Package, Search, Sun, User, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { native, setState, useStore } from "@/lib/client";
import { BASE } from "@/lib/site";
import { Mark } from "./Logo";

const MAIN: [string, string][] = [["Explore", "/explore/"], ["Collections", "/collections/"], ["Match my project", "/match/"], ["Docs", "/docs/"]];
const MORE: [string, string][] = [["Categories", "/categories/"], ["Technologies", "/technologies/"], ["Industries", "/domains/"], ["Trending", "/trending/"], ["Recently published", "/recent/"], ["Community", "/community/"], ["Submit a skill", "/submit/"]];

export function Header() {
  const { bundle, session, theme } = useStore(), path = usePathname(), router = useRouter(), menu = useRef<HTMLDialogElement>(null);
  useEffect(() => { menu.current?.close(); }, [path]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "/" && !e.ctrlKey && !e.metaKey && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName)) { e.preventDefault(); const box = document.getElementById("search"); if (box) box.focus(); else router.push("/explore/"); } };
    addEventListener("keydown", key);
    // Links inside rendered Markdown are plain anchors. In the Android app a full page load of a sub-page would open the start page, so the router takes them.
    const click = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest("a"); if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || a.target || a.hasAttribute("download")) return;
      const url = new URL(a.href); if (url.origin !== location.origin || !url.pathname.endsWith("/") || url.pathname === location.pathname) return;
      e.preventDefault(); router.push(url.pathname.slice(BASE.length) + url.search + url.hash);
    };
    addEventListener("click", click);
    if ("serviceWorker" in navigator && !native() && process.env.NODE_ENV === "production") navigator.serviceWorker.register(`${BASE}/sw.js`, { scope: `${BASE}/` }).catch(() => undefined);
    return () => { removeEventListener("keydown", key); removeEventListener("click", click); };
  }, [router]);
  useEffect(() => { if (theme) document.documentElement.dataset.theme = theme; }, [theme]);
  const flip = () => setState({ theme: document.documentElement.dataset.theme === "dark" ? "light" : "dark" });
  const item = (href: string) => (path.startsWith(href) ? "text-ink underline decoration-mark decoration-[3px] underline-offset-8" : "text-mute hover:text-ink");
  const icon = "grid size-11 place-items-center rounded-lg hover:bg-panel";
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg pt-[env(safe-area-inset-top)]">
      <div className="wrap flex h-16 items-center gap-2">
        <Link href="/" className="mr-4 flex items-center gap-2 text-xl font-bold tracking-tight"><Mark />Kaushal</Link>
        <nav aria-label="Main" className="hidden gap-6 font-medium lg:flex">{MAIN.map(([n, h]) => <Link key={h} href={h} aria-current={path.startsWith(h) ? "page" : undefined} className={item(h)}>{n}</Link>)}</nav>
        <div className="ml-auto flex items-center">
          <Link href="/explore/" aria-label="Search skills" title="Search (press /)" className={icon}><Search size={20} /></Link>
          <Link href="/bundle/" aria-label={`Your bundle, ${bundle.length} skills`} className={`${icon} relative`}><Package size={20} />{bundle.length > 0 && <span aria-hidden className="absolute right-0.5 top-0.5 grid h-5 min-w-5 place-items-center rounded bg-mark px-1 text-xs font-bold text-on-mark">{bundle.length}</span>}</Link>
          <button type="button" onClick={flip} aria-label="Switch between light and dark" className={`${icon} max-sm:hidden`}><Sun size={20} className="hidden dark:block" /><Moon size={20} className="dark:hidden" /></button>
          <Link href="/profile/" aria-label={session ? `Account: ${session.displayName}` : "Account"} className={`${icon} max-sm:hidden`}><User size={20} /></Link>
          <button type="button" aria-label="Menu" onClick={() => menu.current?.showModal()} className={icon}><Menu size={22} /></button>
        </div>
      </div>
      <dialog ref={menu} aria-label="Menu" onClick={(e) => { if (e.target === menu.current) menu.current.close(); }} className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-80 max-w-[88vw] bg-bg p-0 text-ink backdrop:bg-black/50">
        <div className="flex min-h-full flex-col px-5 pb-8 pt-[calc(env(safe-area-inset-top)+.625rem)]">
          <button type="button" aria-label="Close menu" onClick={() => menu.current?.close()} className={`${icon} self-end`}><X size={22} /></button>
          <nav aria-label="All pages" className="text-lg font-medium">
            <ul>{MAIN.map(([n, h]) => <li key={h}><Link href={h} className="block py-2.5">{n}</Link></li>)}</ul>
            <ul className="mt-3 border-t border-line pt-3 text-base">{MORE.map(([n, h]) => <li key={h}><Link href={h} className="block py-2.5">{n}</Link></li>)}</ul>
            <ul className="mt-3 border-t border-line pt-3 text-base">
              <li><Link href="/profile/" className="block py-2.5">{session ? session.displayName : "Account"}</Link></li>
              {session && session.role !== "MEMBER" && <li><Link href="/admin/" className="block py-2.5">Administration</Link></li>}
              <li><button type="button" onClick={flip} className="block py-2.5"><span className="dark:hidden">Dark theme</span><span className="hidden dark:inline">Light theme</span></button></li>
            </ul>
          </nav>
        </div>
      </dialog>
    </header>
  );
}
