import type { Metadata, Viewport } from "next";
import "./globals.css";
import Providers from "@/components/Providers";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import { BASE } from "@/lib/routes";

export const metadata: Metadata = {
  title: { default: "Chromora — Color palettes, generator & design tools", template: "%s · Chromora" },
  description: "Discover thousands of harmonious color palettes, generate your own, check accessibility, preview in real designs and export to CSS, Tailwind, SCSS, JSON, PNG, SVG and PDF.",
  openGraph: { title: "Chromora — Discover Colors. Create Something Beautiful.", description: "Explore, generate and export beautiful color palettes.", type: "website" },
  manifest: `${BASE}/manifest.webmanifest`,
  icons: { apple: `${BASE}/icons/icon-192.png`, icon: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='9' fill='%23635BFF'/%3E%3Ccircle cx='12' cy='12' r='5' fill='white'/%3E%3Ccircle cx='21' cy='18' r='5' fill='%23FFB86B'/%3E%3C/svg%3E" },
};
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#FAF8F5" }, { media: "(prefers-color-scheme: dark)", color: "#0E0D12" }], width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-bg">Skip to content</a>
        <Providers><Nav /><main id="main" className="min-h-[70vh]">{children}</main><Footer /></Providers>
      </body>
    </html>
  );
}
