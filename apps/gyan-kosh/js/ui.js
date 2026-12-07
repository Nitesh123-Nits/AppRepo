// Shared UI helpers: escaping, icons, generated book covers, toasts and bottom sheets.
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const P = {
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  lib: '<path d="M4 4h4v16H4z"/><path d="M10 4h4v16h-4z"/><path d="M16.5 4.5l3.5 1-4 15-3.5-1z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  ask: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.2"/><path d="M12 16.5h.01"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
  toc: '<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  aa: '<path d="M3 19l5-14 5 14"/><path d="M5 14h6"/><path d="M15 19l3.5-9 3.5 9"/><path d="M16.2 16h4.6"/>',
  note: '<path d="M4 4h16v12l-4 4H4z"/><path d="M16 20v-4h4"/><path d="M8 9h8M8 13h5"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.6M8.2 13.2l7.6 4.6"/>',
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  down: '<path d="M12 4v12M6 11l6 6 6-6M5 20h14"/>',
  send: '<path d="M4 12l16-8-6 16-2-7z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  headphones: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="4.5" height="7" rx="1.5"/><rect x="16.5" y="14" width="4.5" height="7" rx="1.5"/>',
  play: '<path d="M7 4.5v15l12.5-7.5z"/>',
  pause: '<path d="M8 4.5v15M16 4.5v15"/>',
  prev: '<path d="M18 5l-9 7 9 7z"/><path d="M6 5v14"/>',
  next: '<path d="M6 5l9 7-9 7z"/><path d="M18 5v14"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  chev: '<path d="M6 9l6 6 6-6"/>',
  lotus: '<path d="M12 20c-4 0-8-2-9-6 3 0 6 1 9 4 3-3 6-4 9-4-1 4-5 6-9 6z"/><path d="M12 18c-2-3-2-8 0-12 2 4 2 9 0 12z"/><path d="M12 18c-3-1-6-5-6-9 3 1 5 4 6 7M12 18c3-1 6-5 6-9-3 1-5 4-6 7"/>'
};
export const icon = (n, cls = "") => `<svg viewBox="0 0 24 24" class="${cls}" aria-hidden="true">${P[n] || ""}</svg>`;

// Brand mark: a lamp flame inside a thin circle — calm, not overtly religious.
export const LOGO = `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29" fill="none" stroke="#b08a3e" stroke-width="1.5"/>
<path d="M32 12c6 8 9 13 9 19a9 9 0 0 1-18 0c0-6 3-11 9-19z" fill="#c9772a"/><path d="M32 22c3 4 4.5 7 4.5 10a4.5 4.5 0 0 1-9 0c0-3 1.5-6 4.5-10z" fill="#f6dd9a"/>
<path d="M18 46h28M22 51h20" stroke="#7a2430" stroke-width="2.2" stroke-linecap="round"/></svg>`;

// ---------- generated covers ----------
const MOTIF = {
  wheel: '<circle cx="0" cy="0" r="26"/><circle cx="0" cy="0" r="5"/>' + Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return `<path d="M${(5 * Math.cos(a)).toFixed(1)} ${(5 * Math.sin(a)).toFixed(1)}L${(26 * Math.cos(a)).toFixed(1)} ${(26 * Math.sin(a)).toFixed(1)}"/>`; }).join(""),
  drop: '<path d="M0 -28c10 14 16 22 16 30a16 16 0 0 1-32 0c0-8 6-16 16-30z"/><circle cx="0" cy="4" r="6"/>',
  flame: '<path d="M0 -30c9 12 14 19 14 27a14 14 0 0 1-28 0c0-8 5-15 14-27z"/><path d="M0 -12c4 6 6 9 6 13a6 6 0 0 1-12 0c0-4 2-7 6-13z"/><path d="M-20 20h40"/>',
  lotus: '<path d="M0 24c-14 0-26-6-30-18 10 0 20 4 30 14 10-10 20-14 30-14-4 12-16 18-30 18z"/><path d="M0 18c-7-10-7-26 0-40 7 14 7 30 0 40z"/><path d="M0 18c-10-4-18-16-18-28 9 3 15 12 18 22M0 18c10-4 18-16 18-28-9 3-15 12-18 22"/>',
  bow: '<path d="M-22 -26c18 12 18 40 0 52"/><path d="M-22 -26v52"/><path d="M-30 0h50M14 -6l8 6-8 6"/>',
  sun: '<circle cx="0" cy="0" r="12"/>' + Array.from({ length: 16 }, (_, i) => { const a = i * Math.PI / 8; const r2 = i % 2 ? 24 : 30; return `<path d="M${(16 * Math.cos(a)).toFixed(1)} ${(16 * Math.sin(a)).toFixed(1)}L${(r2 * Math.cos(a)).toFixed(1)} ${(r2 * Math.sin(a)).toFixed(1)}"/>`; }).join(""),
  leaf: '<path d="M0 30C-22 10-18-18 0-30 18-18 22 10 0 30z"/><path d="M0 30V-26M0 -8l-9-7M0 4l-12-8M0 -8l9-7M0 4l12-8"/>'
};
function hash(s) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); }
export function cover(meta, cat, opts = {}) {
  const hue = (cat?.hue ?? 30) + (hash(meta.id) % 18) - 9;
  const dark = `hsl(${hue} 42% 22%)`, mid = `hsl(${hue} 40% 32%)`;
  const t = meta.title.length > 18 ? meta.title.replace(/ (Upanishad|Purana|Gita|Sutras|Bhagavatam)$/, "\n$1") : meta.title;
  const lines = t.split("\n");
  const fs = lines.some(l => l.length > 14) ? 15 : 18;
  const gid = "g" + meta.id.replace(/\W/g, "");
  return `<svg class="cover" viewBox="0 0 200 300" role="img" aria-label="${esc(meta.title)} cover" ${opts.style ? `style="${opts.style}"` : ""}>
<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs>
<rect width="200" height="300" rx="6" fill="url(#${gid})"/>
<rect x="11" y="11" width="178" height="278" rx="3" fill="none" stroke="#d8b46a" stroke-opacity=".7" stroke-width="1"/>
<rect x="15" y="15" width="170" height="270" rx="2" fill="none" stroke="#d8b46a" stroke-opacity=".3" stroke-width=".6"/>
<g transform="translate(100 104)" fill="none" stroke="#e6c27a" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" opacity=".92">${MOTIF[cat?.motif] || MOTIF.leaf}</g>
<path d="M70 176h60" stroke="#d8b46a" stroke-opacity=".6"/>
<text x="100" y="${lines.length > 1 ? 204 : 212}" text-anchor="middle" fill="#fbf1dc" font-family="Cormorant Garamond, Georgia, serif" font-weight="600" font-size="${fs + 4}">${lines.map((l, i) => `<tspan x="100" dy="${i ? fs + 6 : 0}">${esc(l)}</tspan>`).join("")}</text>
<text x="100" y="262" text-anchor="middle" fill="#e6c27a" fill-opacity=".85" font-family="Source Sans 3, sans-serif" font-size="9.5" letter-spacing="2">${esc(cat?.label || "")}</text>
</svg>`;
}

// ---------- toast & sheets ----------
let toastT;
export function toast(msg) {
  let el = $(".toast"); if (!el) { el = document.createElement("div"); el.className = "toast"; el.setAttribute("role", "status"); document.body.append(el); }
  el.textContent = msg; el.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("show"), 2200);
}

export function sheet(html, onMount) {
  closeSheet();
  const scrim = document.createElement("div"); scrim.className = "scrim";
  const sh = document.createElement("div"); sh.className = "sheet"; sh.setAttribute("role", "dialog"); sh.setAttribute("aria-modal", "true");
  sh.innerHTML = `<div class="grip"></div>${html}`;
  document.body.append(scrim, sh);
  requestAnimationFrame(() => { scrim.classList.add("open"); sh.classList.add("open"); });
  scrim.onclick = closeSheet;
  onMount?.(sh);
  return sh;
}
export function closeSheet() {
  $$(".sheet,.scrim").forEach(el => { el.classList.remove("open"); setTimeout(() => el.remove(), 250); });
}

export const timeAgo = t => {
  const s = (Date.now() - t) / 1000;
  if (s < 60) return "just now"; if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`; if (s < 7 * 86400) return `${Math.floor(s / 86400)} d ago`;
  return new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
};

export async function shareText(title, text) {
  try {
    if (navigator.share) { await navigator.share({ title, text }); return; }
  } catch (e) { if (e.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(text); toast("Copied to clipboard"); } catch { toast("Could not copy"); }
}
