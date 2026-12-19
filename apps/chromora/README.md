# Chromora — Color Palette & Design Inspiration Platform

Deployed as a static export (GitHub Pages web version + Android app via Capacitor). Local-first Next.js 14 (App Router) + TypeScript + Tailwind + Framer Motion + Lucide.

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # static export to out/ (set NEXT_PUBLIC_BASE_PATH=/AppRepo/chromora for GitHub Pages)
npx serve out       # preview the export
npm test           # color math / WCAG / harmony engine / export / image extraction checks
```

## What is implemented (MVP, Phases 1–2 + local Phase 3)

| Route | Feature |
|---|---|
| `/` | Hero with live-recoloring gradient, search, trending, 18 category worlds, featured palettes |
| `/explore` | Infinite scrolling explorer (curated + generated), search by name / HEX / RGB / mood / style / project, filters (count, warm/cool, light/dark, brightness, saturation), sorting |
| `/generate` | 15 harmony modes, lock, add/remove (2–10), HSB + temperature adjust, base color, from-image, undo/redo, 8 alternatives, keyboard shortcuts (Space, L, C, S, Z/Y, arrows, Delete), export, share link |
| `/palettes/:id` | Full detail, per-color formats, role/contrast summary, export panel (CSS vars/classes, SCSS, Tailwind, JSON, JS, gradient, HEX/RGB/HSL, PNG, SVG, PDF), related palettes |
| `/colors/:hex` | Name, HEX/RGB/HSL/HSV/CMYK, shade scale, tints, harmonies, psychology, use cases, contrast, related palettes |
| `/gradients` | Linear/radial/conic, draggable multi-stop editor, CSS + Tailwind output, PNG export, saved + curated gradients |
| `/tools/contrast-checker` | Real WCAG 2.x ratios, AA/AAA, usage matrix, computed alternatives, palette matrix |
| `/tools/image-to-palette` | In-browser k-means extraction, proportions, generated combinations, similar palettes |
| `/preview` | 8 live templates (landing, dashboard, mobile, product, slide, social, poster, brand board) with role assignment |
| `/inspiration` | 30 complete theme sets (website / presentation / branding / creative) |
| `/collections`, `/collections/:id` | Favorites, saved colors, custom collections, JSON/CSS export, public share links |
| `/trending` | Trending / popular / newest / most copied / editor's picks / seasonal / community, palette submission, creator filter |

## Architecture

```
lib/color.ts      conversions (HEX/RGB/HSL/HSV/CMYK/Lab), WCAG luminance + contrast, naming, shades, harmonies
lib/harmony.ts    seeded RNG, 15 generation modes, palette scoring, role assignment, tweak (hue/sat/bri/temp)
lib/palettes.ts   108 curated palettes + deterministic infinite generator (g-<category>-<n>), search/filter engine
lib/export.ts     code formats + PNG/SVG/PDF generation, clipboard + download helpers
lib/gradient.ts   gradient model, CSS + canvas export, curated collections
lib/image.ts      k-means colour extraction
lib/store.ts      zustand + localStorage (favorites, collections, gradients, theme, submissions)
```

Palette ids are self-describing: `c-<slug>` curated, `g-<category>-<index>` generated (same output for everyone, forever), `h-<hex>-<hex>…` any custom palette. That makes every palette linkable with no database.

## Phase 3 hooks (not built — need infrastructure)

Auth (Google / email), PostgreSQL + Prisma, Redis-cached trending and cross-device community are deliberately not faked. All persistence is behind `lib/store.ts`; swap its storage for API calls when the backend lands. Engagement numbers (likes/views/copies) shown on cards are deterministic placeholders until real counters exist.
