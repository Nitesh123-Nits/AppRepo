import type { Metadata, Viewport } from "next";
import "./globals.css";
import Providers from "@/components/Providers";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { BASE, SITE } from "@/lib/routes";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "Penumbra: understand the human mind", template: "%s | Penumbra" },
  description: "A psychology library with 121 in-depth topics, case studies and interactive experiments on behaviour, influence, relationships, manipulation and the brain.",
  openGraph: { siteName: "Penumbra", type: "website", title: "Penumbra: understand the human mind", description: "Explore the mechanisms behind human thought, emotion, influence and manipulation.", images: [`${BASE}/icons/share.png`] },
  manifest: `${BASE}/manifest.webmanifest`,
  icons: { icon: `${BASE}/icons/icon.svg`, apple: `${BASE}/icons/icon-192.png` },
};
export const viewport: Viewport = { themeColor: "#080a13", width: "device-width", initialScale: 1, viewportFit: "cover" };
// Applies the saved theme and reading depth before first paint.
const boot = `try{var s=JSON.parse(localStorage.getItem("penumbra-v1")||"{}").state||{},d=document.documentElement.dataset;d.theme=s.theme||"dark";d.depth=s.depth||"deep"}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" data-depth="deep" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: boot }} /></head>
      <body>
        <a href="#main" className="sr-only z-[100] rounded-md bg-ink px-4 py-2 text-bg focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to content</a>
        <Providers><Header /><main id="main" className="min-h-[70vh]">{children}</main><Footer /></Providers>
      </body>
    </html>
  );
}
