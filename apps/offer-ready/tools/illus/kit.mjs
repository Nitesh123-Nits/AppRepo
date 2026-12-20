// Illustration kit: tiny SVG primitives that the scenes in scenes-*.mjs are composed from.
// Everything is themed by CSS (css/app.css, ".il"): a group's class "k-<tone>" sets --c, and shapes use
//   .b  tinted body (fill = tone mixed into the card colour, stroke = tone)
//   .s  stroke only            .o  solid tone fill          .w  card-coloured fill with tone stroke
// so one inline SVG reads correctly in both the dark and the light theme.
// Tones: ac (indigo), ok (green), warn (amber), info (blue), bad (red), mu (neutral).

const r1 = n => Math.round(n * 10) / 10;
export const escx = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// ---------- text ----------
export function text(x, y, str, o = {}) {
  const { s = 15, w = 550, a = "middle", k = "", cls = "" } = o;
  const c = k ? ` class="${k === "c" ? "tc" : k}${cls ? " " + cls : ""}"` : cls ? ` class="${cls}"` : "";
  return `<text x="${r1(x)}" y="${r1(y)}" font-size="${s}" font-weight="${w}" text-anchor="${a}"${c}>${escx(str)}</text>`;
}
export const tw = (str, s = 15) => String(str).length * s * 0.56; // rough text width
// several lines centred on (x, y)
export function lines(x, y, arr, o = {}) {
  const lh = o.lh || (o.s || 15) * 1.25;
  const y0 = y - ((arr.length - 1) * lh) / 2;
  return arr.map((t, i) => text(x, y0 + i * lh + (o.s || 15) * 0.35, t, o)).join("");
}

// ---------- shapes ----------
export const g = (tone, inner, tr = "") => `<g class="k-${tone}"${tr ? ` transform="${tr}"` : ""}>${inner}</g>`;
export const rect = (x, y, w, h, o = {}) => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" rx="${o.rx ?? 10}" class="${o.cls || "b"}"${o.dash ? ' stroke-dasharray="5 5"' : ""}/>`;
export const circle = (x, y, r, cls = "b") => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" class="${cls}"/>`;
export const path = (d, cls = "s", extra = "") => `<path d="${d}" class="${cls}"${extra}/>`;

// Labelled box. title/sub may be arrays of lines.
export function card(x, y, w, h, o = {}) {
  const { tone = "mu", title = "", sub = "", dash = false, rx = 12 } = o;
  const icon = o.iconScale === 0 ? null : o.icon;
  const T0 = [].concat(title).filter(Boolean), S0 = [].concat(sub).filter(Boolean);
  const fit = (arr, s) => Math.min(s, ...arr.map(t => (w - 14) / (String(t).length * 0.56)));
  const ts = fit(T0, o.ts ?? 15), ss = fit(S0, o.ss ?? 12.5);
  let inner = rect(x, y, w, h, { rx, dash });
  const T = [].concat(title).filter(Boolean), S = [].concat(sub).filter(Boolean);
  if (icon) {
    const iy = y + h / 2 - (T.length || S.length ? 10 : 0) - (T.length + S.length > 1 ? 6 : 0);
    inner += ICON[icon](x + w / 2, iy, o.iconScale ?? 0.62);
    let ty = iy + 26;
    for (const t of T) { inner += text(x + w / 2, ty + 4, t, { s: ts }); ty += ts * 1.2; }
    for (const t of S) { inner += text(x + w / 2, ty + 3, t, { s: ss, w: 450, k: "t2" }); ty += ss * 1.25; }
  } else {
    const all = T.length + S.length;
    let ty = y + h / 2 - ((T.length * ts * 1.2 + S.length * ss * 1.25) / 2) + ts * 0.85;
    if (!all) ty = 0;
    for (const t of T) { inner += text(x + w / 2, ty, t, { s: ts }); ty += ts * 1.2; }
    for (const t of S) { inner += text(x + w / 2, ty + 1, t, { s: ss, w: 450, k: "t2" }); ty += ss * 1.25; }
  }
  return g(tone, inner);
}

// Dashed region (AZ, VPC, cluster, layer)
export function zone(x, y, w, h, o = {}) {
  const { tone = "mu", title = "", a = "start", rx = 14 } = o;
  const tx = a === "start" ? x + 14 : a === "end" ? x + w - 14 : x + w / 2;
  return g(tone, `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" class="z"/>` + (title ? text(tx, y + 19, title.toUpperCase(), { s: 11.5, w: 650, a, k: "c", cls: "cap" }) : ""));
}

export function pill(x, y, str, tone = "mu", o = {}) {
  const s = o.s || 12.5, w = tw(str, s) + 18, h = s + 11;
  return g(tone, rect(x - w / 2, y - h / 2, w, h, { rx: h / 2, cls: o.solid ? "o" : "b" }) + text(x, y + s * 0.36, str, { s, w: 600, k: o.solid ? "on" : "c" }));
}

// Number badge
export const badge = (x, y, n, tone = "ac") => g(tone, circle(x, y, 11, "o") + text(x, y + 4.5, n, { s: 12.5, w: 700, k: "on" }));

// ---------- arrows ----------
// pts: [[x,y], …]. o: { tone, flow (animated dashes), label, lx, ly, both, w, dash, curve }
export function arrow(pts, o = {}) {
  const { tone = "mu", flow = false, label = "", both = false, dash = false, head = true, curve = false } = o;
  let d;
  if (curve && pts.length === 2) {
    const [[x1, y1], [x2, y2]] = pts;
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = x2 - x1, dy = y2 - y1;
    const cx = mx - dy * (curve === true ? 0.25 : curve), cy = my + dx * (curve === true ? 0.25 : curve);
    d = `M${r1(x1)},${r1(y1)} Q${r1(cx)},${r1(cy)} ${r1(x2)},${r1(y2)}`;
    pts = [[x1, y1], [cx, cy], [x2, y2]];
  } else d = "M" + pts.map(p => `${r1(p[0])},${r1(p[1])}`).join(" L");
  const hd = (a, b) => {
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), L = 9, W = 4.6;
    const bx = b[0] - Math.cos(ang) * L, by = b[1] - Math.sin(ang) * L;
    const px = -Math.sin(ang) * W, py = Math.cos(ang) * W;
    return `<path d="M${r1(b[0])},${r1(b[1])} L${r1(bx + px)},${r1(by + py)} L${r1(bx - px)},${r1(by - py)} Z" class="o"/>`;
  };
  let inner = `<path d="${d}" class="ln${flow ? " flow" : ""}${dash ? " dsh" : ""}"/>`;
  if (head) inner += hd(pts[pts.length - 2], pts[pts.length - 1]);
  if (both) inner += hd(pts[1], pts[0]);
  if (label) {
    const m = o.lx != null ? [o.lx, o.ly] : [(pts[0][0] + pts[pts.length - 1][0]) / 2, (pts[0][1] + pts[pts.length - 1][1]) / 2 - 8];
    const s = o.ls || 12;
    inner += `<rect x="${r1(m[0] - tw(label, s) / 2 - 5)}" y="${r1(m[1] - s + 1)}" width="${r1(tw(label, s) + 10)}" height="${s + 6}" rx="4" class="lbg"/>` + text(m[0], m[1] + 2, label, { s, w: 550, k: "c" });
  }
  return g(tone, inner);
}

// ---------- icons (drawn in a 48×48 box centred on 0,0) ----------
const ic = (body) => (x, y, s = 1, tone) => `<g transform="translate(${r1(x)},${r1(y)}) scale(${s})"${tone ? ` class="k-${tone}"` : ""}>${body}</g>`;
function gearPath(R = 17, r = 12, n = 8) {
  let d = "";
  for (let i = 0; i < n * 2; i++) {
    const a0 = (i / (n * 2)) * Math.PI * 2, a1 = ((i + 1) / (n * 2)) * Math.PI * 2, rr = i % 2 ? r : R;
    const p0 = [Math.cos(a0) * rr, Math.sin(a0) * rr], p1 = [Math.cos(a1) * rr, Math.sin(a1) * rr];
    d += (i ? " L" : "M") + `${r1(p0[0])},${r1(p0[1])} L${r1(p1[0])},${r1(p1[1])}`;
  }
  return d + " Z";
}
export const ICON = {
  server: ic(`<rect x="-20" y="-22" width="40" height="13" rx="3" class="b"/><rect x="-20" y="-6.5" width="40" height="13" rx="3" class="b"/><rect x="-20" y="9" width="40" height="13" rx="3" class="b"/><circle cx="-12" cy="-15.5" r="2.2" class="o"/><circle cx="-12" cy="0" r="2.2" class="o"/><circle cx="-12" cy="15.5" r="2.2" class="o"/><path d="M-3,-15.5 H13 M-3,0 H13 M-3,15.5 H13" class="s"/>`),
  db: ic(`<path d="M-19,-14 V14 A19,7 0 0 0 19,14 V-14" class="b"/><ellipse cx="0" cy="-14" rx="19" ry="7" class="b"/><path d="M-19,0 A19,7 0 0 0 19,0" class="s"/>`),
  cache: ic(`<rect x="-20" y="-20" width="40" height="40" rx="10" class="b"/><path d="M4,-14 L-9,3 H0 L-4,14 L9,-3 H0 Z" class="o"/>`),
  user: ic(`<circle cx="0" cy="-9" r="8.5" class="b"/><path d="M-16,19 A16,14 0 0 1 16,19 Z" class="b"/>`),
  users: ic(`<circle cx="9" cy="-11" r="7" class="b"/><path d="M-3,15 A12,12 0 0 1 21,15 Z" class="b"/><circle cx="-6" cy="-7" r="8.5" class="b"/><path d="M-22,20 A16,14 0 0 1 10,20 Z" class="b"/>`),
  phone: ic(`<rect x="-12" y="-21" width="24" height="42" rx="5" class="b"/><path d="M-4,-16 H4" class="s"/><circle cx="0" cy="15" r="2" class="o"/>`),
  laptop: ic(`<rect x="-17" y="-15" width="34" height="23" rx="3" class="b"/><path d="M-23,11 H23 L20,17 H-20 Z" class="b"/>`),
  globe: ic(`<circle r="20" class="b"/><ellipse rx="8.5" ry="20" class="s"/><path d="M-20,0 H20 M-17,-10 H17 M-17,10 H17" class="s"/>`),
  lb: ic(`<circle r="20" class="b"/><path d="M-12,0 H-2 L9,-9 M-2,0 H9 M-2,0 L9,9" class="s th"/><path d="M12,-12 L7,-11 L10,-7 Z M13,0 L9,-3 V3 Z M12,12 L10,7 L7,11 Z" class="o"/>`),
  gateway: ic(`<path d="M0,-21 L18,-10.5 V10.5 L0,21 L-18,10.5 V-10.5 Z" class="b"/><path d="M-7,11 V-1 A7,7 0 0 1 7,-1 V11" class="s th"/>`),
  queue: ic(`<rect x="-24" y="-11" width="48" height="22" rx="11" class="b"/><rect x="-15" y="-5" width="7" height="10" rx="2" class="o"/><rect x="-4" y="-5" width="7" height="10" rx="2" class="o" opacity=".7"/><rect x="7" y="-5" width="7" height="10" rx="2" class="o" opacity=".45"/>`),
  cloud: ic(`<path d="M-15,13 H15 A10,10 0 0 0 16,-7 A13,13 0 0 0 -9,-11 A10,10 0 0 0 -15,13 Z" class="b"/>`),
  lock: ic(`<path d="M-8,-4 V-10 A8,8 0 0 1 8,-10 V-4" class="s th"/><rect x="-14" y="-4" width="28" height="23" rx="5" class="b"/><circle cx="0" cy="6" r="3" class="o"/><path d="M0,8 V13" class="s th"/>`),
  shield: ic(`<path d="M0,-21 L17,-14 V-1 C17,10 9,17 0,21 C-9,17 -17,10 -17,-1 V-14 Z" class="b"/><path d="M-7,0 L-2,5 L8,-6" class="s th"/>`),
  key: ic(`<circle cx="-9" cy="0" r="9" class="b"/><circle cx="-9" cy="0" r="3" class="o"/><path d="M0,0 H19 M13,0 V7 M18,0 V6" class="s th"/>`),
  bucket: ic(`<path d="M-18,-11 L-14,18 H14 L18,-11" class="b"/><ellipse cx="0" cy="-11" rx="18" ry="5.5" class="b"/>`),
  box: ic(`<path d="M0,-20 L18,-10 V10 L0,20 L-18,10 V-10 Z" class="b"/><path d="M-18,-10 L0,0 L18,-10 M0,0 V20" class="s"/>`),
  gear: ic(`<path d="${gearPath()}" class="b"/><circle r="5.5" class="w"/>`),
  chart: ic(`<rect x="-20" y="-20" width="40" height="40" rx="8" class="b"/><rect x="-12" y="2" width="6" height="10" rx="1.5" class="o"/><rect x="-3" y="-5" width="6" height="17" rx="1.5" class="o"/><rect x="6" y="-11" width="6" height="23" rx="1.5" class="o"/>`),
  logs: ic(`<rect x="-16" y="-20" width="32" height="40" rx="5" class="b"/><path d="M-9,-11 H9 M-9,-4 H6 M-9,3 H9 M-9,10 H3" class="s th"/>`),
  trace: ic(`<rect x="-20" y="-20" width="40" height="40" rx="8" class="b"/><rect x="-13" y="-12" width="26" height="5" rx="2" class="o"/><rect x="-8" y="-3" width="15" height="5" rx="2" class="o" opacity=".75"/><rect x="-3" y="6" width="13" height="5" rx="2" class="o" opacity=".5"/>`),
  bell: ic(`<path d="M-13,9 V-2 A13,13 0 0 1 13,-2 V9 L17,14 H-17 Z" class="b"/><path d="M-4,17 A4,4 0 0 0 4,17" class="s th"/>`),
  crown: ic(`<path d="M-17,10 L-19,-10 L-8,-1 L0,-15 L8,-1 L19,-10 L17,10 Z" class="o"/><rect x="-17" y="12" width="34" height="5" rx="2" class="o"/>`),
  clock: ic(`<circle r="19" class="b"/><path d="M0,-11 V0 L8,6" class="s th"/>`),
  funnel: ic(`<path d="M-20,-16 H20 L5,3 V17 L-5,12 V3 Z" class="b"/>`),
  flag: ic(`<path d="M-12,-19 V21" class="s th"/><path d="M-12,-18 H14 L8,-9 L14,0 H-12" class="b"/>`),
  compass: ic(`<circle r="19" class="b"/><path d="M6,-9 L-3,-3 L-6,9 L3,3 Z" class="o"/>`),
  cpu: ic(`<rect x="-14" y="-14" width="28" height="28" rx="5" class="b"/><rect x="-6" y="-6" width="12" height="12" rx="2" class="o"/><path d="M-6,-14 V-20 M0,-14 V-20 M6,-14 V-20 M-6,14 V20 M0,14 V20 M6,14 V20 M-14,-6 H-20 M-14,0 H-20 M-14,6 H-20 M14,-6 H20 M14,0 H20 M14,6 H20" class="s"/>`),
  lambda: ic(`<rect x="-20" y="-20" width="40" height="40" rx="10" class="b"/><path d="M-9,-11 H-4 L9,12 M1,2 L-8,12" class="s th"/>`),
  search: ic(`<circle cx="-4" cy="-4" r="12" class="b"/><path d="M5,5 L16,16" class="s th"/>`),
  spark: ic(`<path d="M0,-20 C2,-6 6,-2 20,0 C6,2 2,6 0,20 C-2,6 -6,2 -20,0 C-6,-2 -2,-6 0,-20 Z" class="o"/>`),
  warn: ic(`<path d="M0,-19 L20,16 H-20 Z" class="b"/><path d="M0,-6 V5" class="s th"/><circle cx="0" cy="10" r="1.8" class="o"/>`),
  eye: ic(`<path d="M-21,0 C-12,-14 12,-14 21,0 C12,14 -12,14 -21,0 Z" class="b"/><circle r="6" class="o"/>`),
  doc: ic(`<path d="M-15,-20 H7 L15,-12 V20 H-15 Z" class="b"/><path d="M7,-20 V-12 H15" class="s"/><path d="M-8,-4 H8 M-8,3 H8 M-8,10 H3" class="s"/>`),
  code: ic(`<rect x="-20" y="-17" width="40" height="34" rx="7" class="b"/><path d="M-7,-6 L-13,0 L-7,6 M7,-6 L13,0 L7,6 M3,-8 L-3,8" class="s th"/>`),
  check: ic(`<circle r="18" class="b"/><path d="M-8,0 L-2,6 L9,-6" class="s th"/>`),
  cross: ic(`<circle r="18" class="b"/><path d="M-6,-6 L6,6 M6,-6 L-6,6" class="s th"/>`),
  heart: ic(`<path d="M0,16 C-22,2 -18,-16 -6,-15 C-2,-15 0,-11 0,-9 C0,-11 2,-15 6,-15 C18,-16 22,2 0,16 Z" class="b"/><path d="M-10,0 H-4 L-1,-6 L3,6 L6,0 H10" class="s"/>`),
  pod: ic(`<path d="M0,-20 L17.3,-10 V10 L0,20 L-17.3,10 V-10 Z" class="b"/><rect x="-7" y="-7" width="14" height="14" rx="3" class="o"/>`),
  wheel: ic(`<circle r="13" class="b"/><circle r="4" class="o"/><path d="M0,-13 V-20 M0,13 V20 M-13,0 H-20 M13,0 H20 M-9.2,-9.2 L-14,-14 M9.2,9.2 L14,14 M-9.2,9.2 L-14,14 M9.2,-9.2 L14,-14" class="s th"/>`),
  terminal: ic(`<rect x="-20" y="-16" width="40" height="32" rx="6" class="b"/><path d="M-11,-5 L-5,0 L-11,5 M-1,6 H9" class="s th"/>`),
  dollar: ic(`<circle r="19" class="b"/><path d="M6,-7 C4,-10 -7,-10 -7,-4 C-7,2 7,0 7,6 C7,11 -5,11 -7,7 M0,-13 V13" class="s th"/>`),
  bolt: ic(`<path d="M5,-20 L-12,3 H0 L-5,20 L12,-3 H0 Z" class="o"/>`),
  layers: ic(`<path d="M0,-18 L20,-8 L0,2 L-20,-8 Z" class="b"/><path d="M-20,0 L0,10 L20,0 M-20,8 L0,18 L20,8" class="s th"/>`),
  wrench: ic(`<path d="M8,-19 A10,10 0 0 0 -2,-6 L-17,9 A4,4 0 0 0 -11,15 L4,0 A10,10 0 0 0 17,-10 L11,-6 L6,-11 Z" class="b"/>`),
  fire: ic(`<path d="M0,20 C-12,20 -16,10 -13,2 C-10,-6 -4,-8 -3,-19 C5,-14 8,-6 6,0 C9,-2 10,-5 10,-8 C16,0 15,20 0,20 Z" class="b"/>`),
  thermo: ic(`<rect x="-5" y="-20" width="10" height="28" rx="5" class="b"/><circle cx="0" cy="12" r="8" class="o"/><path d="M0,10 V-12" class="s th"/>`),
};
export const icon = (name, x, y, s = 1, tone = "mu") => g(tone, ICON[name](x, y, s));

// ---------- wrapper ----------
export function svg(w, h, body, label = "") {
  return `<svg class="il" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img"${label ? ` aria-label="${escx(label)}"` : ""} xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
}
