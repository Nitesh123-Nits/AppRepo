import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import { Header } from "@/components/Header";
import { BASE, REPO, SITE } from "@/lib/site";

const description = "A free library of engineering skills: coding standards, architecture guidelines and AI-ready instructions you can download and use in any project.";
export const metadata: Metadata = {
  metadataBase: new URL(`${SITE}/`), title: { default: "Kaushal: engineering skills for developers and coding agents", template: "%s · Kaushal" }, description, manifest: `${BASE}/manifest.webmanifest`,
  icons: { icon: [{ url: `${BASE}/icons/icon.svg`, type: "image/svg+xml" }, { url: `${BASE}/icons/icon-192.png`, sizes: "192x192" }], apple: `${BASE}/icons/icon-192.png` },
  openGraph: { type: "website", siteName: "Kaushal", description, images: [`${SITE}/icons/share.png`] }, twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#0f1214" }] };
// Runs before the first paint, so the page never flashes in the wrong theme.
const theme = `try{var t=JSON.parse(localStorage.getItem("kaushal")||"{}").theme}catch(e){}document.documentElement.dataset.theme=t||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light")`;
const LINKS: [string, [string, string][]][] = [
  ["Find", [["Explore all", "/explore/"], ["Categories", "/categories/"], ["Technologies", "/technologies/"], ["Industries", "/domains/"], ["Collections", "/collections/"]]],
  ["Use", [["Match my project", "/match/"], ["Your bundle", "/bundle/"], ["Getting started", "/docs/"], ["Coding agents", "/docs/agents/"]]],
  ["Take part", [["Submit a skill", "/submit/"], ["The skill standard", "/docs/standard/"], ["Community", "/community/"], ["Trending", "/trending/"], ["Recently published", "/recent/"]]],
];
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: theme }} /></head>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-mark focus:px-4 focus:py-2 focus:text-on-mark">Skip to content</a>
        <Header />
        <main id="main" tabIndex={-1} className="min-h-[70vh] outline-none">{children}</main>
        <footer className="mt-20 border-t border-line bg-panel"><div className="wrap grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-4">
          <div><p className="font-bold">Kaushal</p><p className="mt-1 max-w-xs text-mute">Kaushal is Hindi for skill. Free to use, MIT licensed, no account needed.</p><p className="mt-3"><a className="link" href={REPO} target="_blank" rel="noopener noreferrer">Source on GitHub</a></p></div>
          {LINKS.map(([title, links]) => <nav key={title} aria-label={title}><p className="font-bold">{title}</p><ul className="mt-1">{links.map(([n, h]) => <li key={h}><Link href={h} className="inline-block py-1 text-mute hover:text-ink hover:underline">{n}</Link></li>)}</ul></nav>)}
        </div></footer>
      </body>
    </html>
  );
}
