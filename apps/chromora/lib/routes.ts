// Static-export friendly routes: dynamic ids travel in the query string, so any palette,
// color or shared collection resolves on GitHub Pages and inside the Android app.
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export const paletteHref = (id: string) => `/palettes/?id=${encodeURIComponent(id)}`;
export const colorHref = (hex: string) => `/colors/?hex=${hex.replace("#", "")}`;
export const collectionHref = (id: string) => `/collections/view/?id=${encodeURIComponent(id)}`;
export const absolute = (path: string) => (typeof window === "undefined" ? "" : `${window.location.origin}${BASE}${path}`);
