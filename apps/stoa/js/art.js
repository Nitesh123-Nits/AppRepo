// Stoa illustrations: original SVG scenes, philosopher busts and icons. No images are downloaded; everything works offline.
globalThis.StoaArt = (() => {
  let uid = 0;
  const nid = () => "a" + (++uid);
  const rnd = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const wrap = (inner, vb = "0 0 400 240") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" preserveAspectRatio="xMidYMid slice" role="img" aria-hidden="true" focusable="false">${inner}</svg>`;
  const stop = ([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ""}/>`;
  const lg = (id, stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops.map(stop).join("")}</linearGradient>`;
  const rg = (id, stops, cx = .5, cy = .5, r = .5) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops.map(stop).join("")}</radialGradient>`;
  const marble = id => lg(id, [[0, "#fdf8ec"], [.45, "#e9dfc9"], [1, "#a79b80"]], 0, 0, 1, 0);

  function stars(n, seed, w, h, color = "#fff") {
    const r = rnd(seed); let s = "";
    for (let i = 0; i < n; i++) s += `<circle cx="${(r() * w).toFixed(1)}" cy="${(r() * h).toFixed(1)}" r="${(r() * 1.1 + .3).toFixed(2)}" fill="${color}" opacity="${(r() * .6 + .3).toFixed(2)}"/>`;
    return s;
  }
  function column(cx, top, bot, w, fill) {
    const x = cx - w / 2, h = bot - top, f = [];
    for (let i = 1; i < 4; i++) f.push(`<line x1="${(x + w * i / 4).toFixed(1)}" y1="${top + 8}" x2="${(x + w * i / 4).toFixed(1)}" y2="${bot - 6}" stroke="#6f6550" stroke-opacity=".22" stroke-width="1"/>`);
    return `<g><rect x="${x - 4}" y="${top}" width="${w + 8}" height="7" rx="1.5" fill="${fill}"/><rect x="${x}" y="${top + 7}" width="${w}" height="${h - 14}" fill="${fill}"/>${f.join("")}<rect x="${x - 5}" y="${bot - 7}" width="${w + 10}" height="7" rx="1.5" fill="${fill}"/></g>`;
  }
  function temple(cx, base, w, h, fill, cols = 4) {
    const x0 = cx - w / 2, ph = h * .28, colH = h - ph - 6;
    let s = `<polygon points="${x0 - 4},${base - colH - 6} ${cx},${base - h} ${x0 + w + 4},${base - colH - 6}" fill="${fill}"/><rect x="${x0 - 4}" y="${base - colH - 6}" width="${w + 8}" height="6" fill="${fill}"/>`;
    for (let i = 0; i < cols; i++) s += column(x0 + 6 + (w - 12) * i / (cols - 1), base - colH, base - 3, Math.max(4, w / cols / 3), fill);
    return s + `<rect x="${x0 - 6}" y="${base - 3}" width="${w + 12}" height="3" fill="${fill}"/>`;
  }
  const waves = (y, amp, n, color, op, seed = 3, w = 400) => {
    const r = rnd(seed); let s = "";
    for (let i = 0; i < n; i++) { const yy = y + i * (amp * 1.6), o = r() * 40; s += `<path d="M${-o} ${yy} q 25 ${-amp} 50 0 t 50 0 t 50 0 t 50 0 t 50 0 t 50 0 t 50 0 t 50 0 t 50 0" fill="none" stroke="${color}" stroke-opacity="${op}" stroke-width="1.4"/>`; }
    return s;
  };
  const star8 = (cx, cy, R, r, fill) => { let p = []; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8 - Math.PI / 2, rr = i % 2 ? r : R; p.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`); } return `<polygon points="${p.join(" ")}" fill="${fill}"/>`; };

  const scenes = {
    porch(id) {
      return wrap(`<defs>${lg(id + "s", [[0, "#070b1c"], [.42, "#2a2c55"], [.72, "#b4603f"], [1, "#f6bf72"]])}${rg(id + "u", [[0, "#fff3c4", 1], [.35, "#ffd27a", .75], [1, "#ffb25a", 0]])}${marble(id + "m")}${lg(id + "e", [[0, "#f6bf72"], [.25, "#7f4a5c"], [1, "#0d1330"]])}</defs>
      <rect width="400" height="240" fill="url(#${id}s)"/>${stars(46, 11, 400, 120)}
      <circle cx="200" cy="152" r="100" fill="url(#${id}u)"/><circle cx="200" cy="152" r="24" fill="#fff0bd"/>
      <path d="M0 162 L46 138 L92 152 L146 124 L196 154 L252 132 L312 152 L364 130 L400 150 V180 H0Z" fill="#2a2a50" opacity=".9"/>
      <rect y="160" width="400" height="80" fill="url(#${id}e)"/>
      ${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${200 - 70 + i * 6}" y="${166 + i * 9}" width="${140 - i * 12}" height="2.2" fill="#ffe3a1" opacity="${.7 - i * .09}"/>`).join("")}
      <path d="M40 40 l5 -4 l5 4 M60 28 l4 -3 l4 3 M330 52 l4 -3 l4 3" stroke="#0b0f22" stroke-width="1.4" fill="none" opacity=".7"/>
      <rect x="0" y="22" width="400" height="22" fill="url(#${id}m)"/><rect x="0" y="44" width="400" height="5" fill="#b3a78d"/>
      ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19].map(i => `<rect x="${i * 20 + 5}" y="26" width="9" height="14" fill="#a79b80" opacity=".5"/>`).join("")}
      ${[40, 120, 200, 280, 360].map(x => column(x, 49, 204, 26, `url(#${id}m)`)).join("")}
      <rect y="204" width="400" height="12" fill="#cfc4ab"/><rect y="216" width="400" height="24" fill="#a99d83"/>
      <rect y="204" width="400" height="2" fill="#fff6dc" opacity=".6"/>`);
    },
    control(id) {
      const arrows = [20, 65, 110, 155, 200, 245, 290, 335].map(a => { const rad = a * Math.PI / 180, x1 = 200 + 190 * Math.cos(rad), y1 = 120 + 190 * Math.sin(rad), x2 = 200 + 112 * Math.cos(rad), y2 = 120 + 112 * Math.sin(rad); return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#e08a5a" stroke-width="1.6" stroke-dasharray="4 5" opacity=".75"/><circle cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="3" fill="#e08a5a"/>`; }).join("");
      return wrap(`<defs>${rg(id + "b", [[0, "#1d4a5a"], [1, "#07101f"]], .5, .5, .8)}${rg(id + "g", [[0, "#ffe7a6", .95], [1, "#f1d28a", 0]])}${marble(id + "m")}</defs>
      <rect width="400" height="240" fill="url(#${id}b)"/>${stars(40, 5, 400, 240)}
      ${arrows}
      <circle cx="200" cy="120" r="108" fill="none" stroke="#e08a5a" stroke-opacity=".35" stroke-width="1.5" stroke-dasharray="2 6"/>
      <circle cx="200" cy="120" r="92" fill="none" stroke="#d8b46a" stroke-width="2.2"/>
      <circle cx="200" cy="120" r="70" fill="#0c2231" opacity=".75"/>
      <circle cx="200" cy="120" r="70" fill="url(#${id}g)" opacity=".5"/>
      <circle cx="200" cy="120" r="70" fill="none" stroke="#f1d28a" stroke-opacity=".6"/>
      ${temple(200, 148, 74, 52, `url(#${id}m)`, 4)}
      <path d="M130 148 H270" stroke="#d8b46a" stroke-width="1.2"/>`);
    },
    mind(id) {
      const rays = Array.from({ length: 24 }, (_, i) => { const a = i * 15 * Math.PI / 180; return `<line x1="${(200 + 66 * Math.cos(a)).toFixed(1)}" y1="${(120 + 66 * Math.sin(a)).toFixed(1)}" x2="${(200 + (i % 2 ? 96 : 118) * Math.cos(a)).toFixed(1)}" y2="${(120 + (i % 2 ? 96 : 118) * Math.sin(a)).toFixed(1)}" stroke="#f1d28a" stroke-opacity="${i % 2 ? .35 : .6}" stroke-width="1.4"/>`; }).join("");
      return wrap(`<defs>${rg(id + "b", [[0, "#233c78"], [1, "#070b1c"]], .5, .5, .85)}${rg(id + "i", [[0, "#9fe0d4"], [.55, "#2f7f8a"], [1, "#0f3345"]])}${lg(id + "w", [[0, "#fdf8ec"], [1, "#d9cfba"]])}</defs>
      <rect width="400" height="240" fill="url(#${id}b)"/>${stars(60, 21, 400, 240)}${rays}
      <path d="M72 120 Q200 24 328 120 Q200 216 72 120Z" fill="url(#${id}w)" stroke="#d8b46a" stroke-width="2.2"/>
      <circle cx="200" cy="120" r="46" fill="url(#${id}i)"/><circle cx="200" cy="120" r="46" fill="none" stroke="#0a2230" stroke-width="2"/>
      <path d="M160 140 L182 110 L196 126 L212 104 L240 140Z" fill="#0b2a3b" opacity=".85"/>
      <circle cx="200" cy="120" r="19" fill="#050913"/><circle cx="192" cy="112" r="6" fill="#fff" opacity=".9"/><circle cx="208" cy="128" r="2.5" fill="#fff" opacity=".6"/>
      <path d="M72 120 Q200 24 328 120" fill="none" stroke="#fff6dc" stroke-opacity=".5" stroke-width="1"/>`);
    },
    emotions(id) {
      return wrap(`<defs>${lg(id + "s", [[0, "#0a0f20"], [.6, "#1d2b4a"], [1, "#2d4766"]])}${lg(id + "e", [[0, "#1f4a66"], [1, "#07121f"]])}${lg(id + "b", [[0, "#ffe9a8", .85], [1, "#ffe9a8", 0]], 0, .5, 1, .5)}${marble(id + "m")}</defs>
      <rect width="400" height="240" fill="url(#${id}s)"/>${stars(26, 9, 400, 70)}
      <circle cx="66" cy="46" r="20" fill="#e9eefc" opacity=".9"/><circle cx="74" cy="42" r="19" fill="#1d2b4a"/>
      <path d="M0 70 q40 -34 90 -12 q40 -34 96 -6 q50 -28 110 0 q50 -22 104 4 V104 H0Z" fill="#101a31" opacity=".95"/>
      <path d="M178 40 L162 80 H178 L164 118" fill="none" stroke="#f6e7a1" stroke-width="2.6" stroke-linejoin="round" opacity=".9"/>
      <path d="M298 104 L70 66 L70 142Z" fill="url(#${id}b)"/>
      <rect y="150" width="400" height="90" fill="url(#${id}e)"/>
      ${waves(156, 6, 7, "#9fc7e0", .35, 4)}
      <path d="M0 214 q50 -22 100 0 t100 0 t100 0 t100 0 V240 H0Z" fill="#0a1a2a"/>
      <path d="M262 214 L276 168 H328 L346 214Z" fill="#17212f"/><path d="M250 214 H360 L372 240 H240Z" fill="#0f1722"/>
      <path d="M286 168 L292 112 H316 L322 168Z" fill="url(#${id}m)"/><path d="M286 138 H322 M288 154 H320" stroke="#c4623f" stroke-width="7" opacity=".9"/>
      <rect x="290" y="96" width="28" height="16" fill="#fff0bd"/><rect x="286" y="92" width="36" height="5" fill="#2a3550"/><polygon points="288,92 304,76 320,92" fill="#2a3550"/>
      <circle cx="304" cy="104" r="10" fill="#fff0bd" opacity=".95"/>
      <path d="M0 200 q30 -14 60 0 t60 0 t60 0" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2"/>`);
    },
    courage(id) {
      return wrap(`<defs>${lg(id + "s", [[0, "#1a1c3d"], [.5, "#b2566c"], [1, "#ffc67a"]])}${rg(id + "u", [[0, "#fff1c2", 1], [1, "#ffc67a", 0]])}${lg(id + "k", [[0, "#2c3050"], [1, "#0c1020"]])}${lg(id + "f", [[0, "#fff1b0"], [.5, "#ffb04a"], [1, "#e0502a"]])}</defs>
      <rect width="400" height="240" fill="url(#${id}s)"/>${stars(24, 4, 400, 90)}
      <circle cx="270" cy="112" r="70" fill="url(#${id}u)"/><circle cx="270" cy="116" r="22" fill="#fff4cf"/>
      <path d="M0 170 L70 112 L120 148 L190 80 L250 140 L300 104 L400 168 V240 H0Z" fill="#4a3f6a" opacity=".8"/>
      <path d="M-10 240 L90 128 L132 150 L206 40 L304 168 L340 140 L420 240Z" fill="url(#${id}k)"/>
      <path d="M206 40 L190 70 L200 66 L208 82 L216 64 L228 74Z" fill="#f1ead8"/>
      <path d="M92 130 L104 142 L90 150 L98 160" stroke="#f1ead8" stroke-width="2" fill="none" opacity=".7"/>
      <path d="M60 238 L96 206 L82 196 L130 164 L118 152 L170 118 L160 108 L206 66" fill="none" stroke="#f1d28a" stroke-width="2" stroke-dasharray="3 5"/>
      <rect x="205" y="18" width="3" height="26" fill="#d8b46a"/><path d="M208 20 q14 4 22 -2 q-6 10 0 16 q-12 -4 -22 2Z" fill="url(#${id}f)"/>
      <path d="M206 6 q-10 10 0 16 q10 -6 0 -16Z" fill="url(#${id}f)"/>`);
    },
    decisions(id) {
      return wrap(`<defs>${lg(id + "s", [[0, "#0f1736"], [.55, "#4a4e86"], [1, "#e4a077"]])}${rg(id + "g", [[0, "#ffe7a6", .8], [1, "#ffe7a6", 0]])}${lg(id + "r", [[0, "#6d6a53"], [1, "#2b2b25"]])}</defs>
      <rect width="400" height="240" fill="url(#${id}s)"/>${stars(36, 8, 400, 110)}
      <circle cx="200" cy="52" r="52" fill="url(#${id}g)"/>
      <circle cx="200" cy="52" r="30" fill="none" stroke="#f1d28a" stroke-width="1.6"/><circle cx="200" cy="52" r="36" fill="none" stroke="#f1d28a" stroke-opacity=".5" stroke-dasharray="2 4"/>
      ${star8(200, 52, 30, 7, "#f1d28a")}<polygon points="200,16 204,52 200,48 196,52" fill="#e0502a"/>
      <path d="M0 150 q60 -22 120 -4 q80 -26 160 0 q70 -16 120 2 V240 H0Z" fill="#2a2c50"/>
      <path d="M200 244 L200 196 Q200 172 150 162 Q96 154 40 156" fill="none" stroke="#6d6850" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M200 196 Q200 172 250 162 Q304 154 360 156" fill="none" stroke="#6d6850" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M200 244 L200 196 Q200 172 150 162 Q96 154 40 156 M200 196 Q200 172 250 162 Q304 154 360 156" fill="none" stroke="#f1d28a" stroke-opacity=".7" stroke-dasharray="4 7" stroke-width="1.8"/>
      <rect x="218" y="168" width="3" height="30" fill="#d8b46a"/><polygon points="221,170 250,177 221,184" fill="#e08a5a"/>
      <rect x="180" y="168" width="3" height="30" fill="#d8b46a"/><polygon points="183,170 154,177 183,184" fill="#7fb7d6"/>`);
    },
    discipline(id) {
      const steps = Array.from({ length: 9 }, (_, i) => { const w = 360 - i * 30, y = 232 - i * 15; return `<rect x="${200 - w / 2}" y="${y}" width="${w}" height="9" fill="${i % 2 ? "#cfc4ab" : "#e6dcc6"}"/><rect x="${200 - w / 2}" y="${y + 9}" width="${w}" height="6" fill="#8d8268"/>`; }).join("");
      return wrap(`<defs>${lg(id + "s", [[0, "#0d2a3d"], [.55, "#2e6a76"], [1, "#f3c982"]])}${rg(id + "u", [[0, "#fff1c2", .95], [1, "#ffc67a", 0]])}${marble(id + "m")}</defs>
      <rect width="400" height="240" fill="url(#${id}s)"/>${stars(24, 6, 400, 100)}
      <circle cx="200" cy="64" r="92" fill="url(#${id}u)"/>
      ${Array.from({ length: 14 }, (_, i) => { const a = (i * 13 - 85) * Math.PI / 180; return `<line x1="200" y1="70" x2="${(200 + 260 * Math.cos(a)).toFixed(1)}" y2="${(70 + 260 * Math.sin(a)).toFixed(1)}" stroke="#fff3cf" stroke-opacity=".12" stroke-width="5"/>`; }).join("")}
      ${temple(200, 100, 70, 52, `url(#${id}m)`, 4)}
      ${steps}`);
    },
    people(id) {
      const rings = [[44, 6], [78, 10], [112, 14]]; let nodes = "", lines = "";
      rings.forEach(([R, n], k) => { for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI + k * .4, x = 200 + R * 1.5 * Math.cos(a), y = 120 + R * .95 * Math.sin(a); lines += `<line x1="200" y1="120" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#f1d28a" stroke-opacity="${.22 - k * .05}"/>`; nodes += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(5.5 - k * .8).toFixed(1)}" fill="${["#f1d28a", "#7fb7d6", "#8fbf9a"][k]}"/>`; } });
      return wrap(`<defs>${rg(id + "b", [[0, "#3a2650"], [1, "#0b0a1b"]], .5, .5, .85)}${rg(id + "g", [[0, "#ffe7a6", .9], [1, "#ffe7a6", 0]])}</defs>
      <rect width="400" height="240" fill="url(#${id}b)"/>${stars(30, 12, 400, 240)}
      ${rings.map(([R], k) => `<ellipse cx="200" cy="120" rx="${R * 1.5}" ry="${R * .95}" fill="none" stroke="#d8b46a" stroke-opacity="${.7 - k * .2}" stroke-width="1.4" ${k ? 'stroke-dasharray="3 5"' : ""}/>`).join("")}
      ${lines}<circle cx="200" cy="120" r="40" fill="url(#${id}g)"/>${nodes}
      <circle cx="200" cy="120" r="13" fill="#f1d28a"/><circle cx="200" cy="120" r="13" fill="none" stroke="#fff6dc" stroke-width="2"/>`);
    },
    leadership(id) {
      let spokes = ""; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; spokes += `<line x1="${(332 + 12 * Math.cos(a)).toFixed(1)}" y1="${(176 + 12 * Math.sin(a)).toFixed(1)}" x2="${(332 + 46 * Math.cos(a)).toFixed(1)}" y2="${(176 + 46 * Math.sin(a)).toFixed(1)}" stroke="#d8b46a" stroke-width="4" stroke-linecap="round"/><circle cx="${(332 + 50 * Math.cos(a)).toFixed(1)}" cy="${(176 + 50 * Math.sin(a)).toFixed(1)}" r="4" fill="#d8b46a"/>`; }
      return wrap(`<defs>${lg(id + "s", [[0, "#060a1a"], [.6, "#1a2c52"], [1, "#385a85"]])}${lg(id + "e", [[0, "#2f5878"], [1, "#07121f"]])}${rg(id + "m", [[0, "#fff6dc", 1], [.4, "#fff6dc", .3], [1, "#fff6dc", 0]])}</defs>
      <rect width="400" height="240" fill="url(#${id}s)"/>${stars(56, 17, 400, 120)}
      <circle cx="84" cy="52" r="46" fill="url(#${id}m)"/><circle cx="84" cy="52" r="17" fill="#fff6dc"/>
      <rect y="132" width="400" height="108" fill="url(#${id}e)"/>${waves(140, 5, 8, "#9fc7e0", .3, 14)}
      ${Array.from({ length: 5 }, (_, i) => `<rect x="${84 - 26 + i * 6}" y="${136 + i * 9}" width="${52 - i * 12}" height="2" fill="#fff6dc" opacity="${.6 - i * .09}"/>`).join("")}
      <path d="M140 160 L260 160 L244 184 L158 184Z" fill="#3a2a22"/><path d="M140 160 L260 160" stroke="#d8b46a" stroke-width="2"/>
      <rect x="198" y="64" width="3" height="96" fill="#2a1f19"/>
      <path d="M200 70 Q246 108 230 150 L200 150Z" fill="#f3ecdd"/><path d="M198 76 Q160 112 168 150 L198 150Z" fill="#e6dcc6"/>
      <polygon points="201,64 224,70 201,76" fill="#e0502a"/>
      ${spokes}<circle cx="332" cy="176" r="40" fill="none" stroke="#d8b46a" stroke-width="5"/><circle cx="332" cy="176" r="10" fill="#b4863a"/>`);
    },
    prosperity(id) {
      const fruit = r => Array.from({ length: 26 }, () => `<circle cx="${(112 + r() * 176).toFixed(1)}" cy="${(48 + r() * 80).toFixed(1)}" r="${(2.2 + r() * 1.6).toFixed(1)}" fill="#f1d28a"/>`).join("");
      const rr = rnd(33);
      const field = Array.from({ length: 7 }, (_, i) => `<path d="M${-20 + i * 70} 240 Q${150 + i * 10} 190 200 168" fill="none" stroke="#6f8a52" stroke-opacity=".5" stroke-width="2"/>`).join("");
      return wrap(`<defs>${lg(id + "s", [[0, "#2a3f5e"], [.5, "#d9885e"], [1, "#ffd896"]])}${rg(id + "u", [[0, "#fff1c2", 1], [1, "#ffd27a", 0]])}${lg(id + "g", [[0, "#8fa86a"], [1, "#3f5a34"]])}${lg(id + "t", [[0, "#6a4d3a"], [1, "#2c1d15"]])}</defs>
      <rect width="400" height="240" fill="url(#${id}s)"/><circle cx="318" cy="94" r="80" fill="url(#${id}u)"/><circle cx="318" cy="94" r="22" fill="#fff4cf"/>
      <path d="M0 150 q80 -28 160 -4 q120 -34 240 -2 V240 H0Z" fill="#5a6f4a" opacity=".8"/>
      <path d="M0 176 q100 -30 200 -6 q100 -26 200 -4 V240 H0Z" fill="url(#${id}g)"/>${field}
      <path d="M194 214 Q190 170 200 140 Q206 118 190 100 M200 140 Q232 126 246 96 M196 150 Q164 134 150 104" fill="none" stroke="url(#${id}t)" stroke-width="12" stroke-linecap="round"/>
      <path d="M194 214 Q190 170 200 140 Q206 118 190 100" fill="none" stroke="#a37a58" stroke-width="2" stroke-opacity=".5"/>
      ${[[200, 76, 46], [150, 88, 38], [248, 86, 38], [112, 112, 28], [286, 110, 28], [176, 56, 30], [226, 54, 30]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#7f9c68"/>`).join("")}
      ${[[200, 76, 46], [150, 88, 38], [248, 86, 38]].map(([x, y, r]) => `<circle cx="${x - 8}" cy="${y - 8}" r="${r * .7}" fill="#9db67c" opacity=".7"/>`).join("")}
      ${fruit(rr)}
      <g fill="#f1d28a" stroke="#b4863a" stroke-width="1.2"><ellipse cx="56" cy="214" rx="20" ry="6"/><ellipse cx="56" cy="207" rx="20" ry="6"/><ellipse cx="56" cy="200" rx="20" ry="6"/><ellipse cx="86" cy="218" rx="16" ry="5"/><ellipse cx="86" cy="212" rx="16" ry="5"/></g>`);
    },
    meaning(id) {
      return wrap(`<defs>${rg(id + "b", [[0, "#1b1f4a"], [1, "#04050f"]], .5, .45, .9)}${rg(id + "m", [[0, "#fffdf2", 1], [.5, "#f5ecd0", .55], [1, "#f5ecd0", 0]])}${lg(id + "w", [[0, "#e9eefc", .35], [1, "#e9eefc", .08]], 0, 0, 1, 1)}${lg(id + "sd", [[0, "#f1d28a"], [1, "#b4863a"]])}</defs>
      <rect width="400" height="240" fill="url(#${id}b)"/>
      <path d="M-20 200 Q120 90 220 120 T430 30" fill="none" stroke="url(#${id}w)" stroke-width="46" opacity=".55"/>
      ${stars(110, 41, 400, 240)}
      <circle cx="318" cy="62" r="52" fill="url(#${id}m)"/><circle cx="318" cy="62" r="24" fill="#f6efd8"/><circle cx="310" cy="56" r="5" fill="#d9cfba" opacity=".6"/><circle cx="326" cy="70" r="4" fill="#d9cfba" opacity=".5"/>
      <rect x="150" y="28" width="100" height="8" rx="3" fill="#d8b46a"/><rect x="150" y="204" width="100" height="8" rx="3" fill="#d8b46a"/>
      <path d="M158 36 L242 36 Q242 90 204 120 Q242 150 242 204 L158 204 Q158 150 196 120 Q158 90 158 36Z" fill="#aab9e8" fill-opacity=".14" stroke="#e9eefc" stroke-opacity=".7" stroke-width="2"/>
      <path d="M170 36 L230 36 Q228 62 204 82Z" fill="url(#${id}sd)" opacity=".9"/>
      <rect x="199" y="84" width="2.4" height="106" fill="#f1d28a"/>
      <path d="M160 204 L240 204 Q226 180 200 168 Q174 180 160 204Z" fill="url(#${id}sd)"/>`);
    },
    practice(id) {
      const leaf = (cx, cy, R, n, flip) => Array.from({ length: n }, (_, i) => { const th = flip ? 80 - i * 155 / (n - 1) : 100 + i * 155 / (n - 1), a = th * Math.PI / 180, x = cx + R * Math.cos(a), y = cy + R * Math.sin(a), rot = th + (flip ? 22 : -22); return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="5.6" ry="13" transform="rotate(${rot.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="url(#GRAD)" opacity="${(.95 - .35 * (i / n)).toFixed(2)}"/>`; }).join("");
      const L = leaf(200, 122, 74, 14, false).replace(/GRAD/g, id + "l"), Rr = leaf(200, 122, 74, 14, true).replace(/GRAD/g, id + "l");
      return wrap(`<defs>${lg(id + "s", [[0, "#10163a"], [.6, "#5a3f6a"], [1, "#f0a56e"]])}${lg(id + "l", [[0, "#f6e3a3"], [1, "#b4863a"]])}${rg(id + "u", [[0, "#fff1c2", 1], [1, "#ffc67a", 0]])}${lg(id + "f", [[0, "#fff1b0"], [.5, "#ffb04a"], [1, "#e0502a"]])}</defs>
      <rect width="400" height="240" fill="url(#${id}s)"/>${stars(36, 31, 400, 110)}
      <circle cx="200" cy="124" r="100" fill="url(#${id}u)"/>${L}${Rr}
      <path d="M200 190 L200 108" stroke="#d8b46a" stroke-width="5" stroke-linecap="round"/><path d="M186 190 H214 L208 198 H192Z" fill="#b4863a"/>
      <path d="M200 66 Q216 90 200 108 Q184 90 200 66Z" fill="url(#${id}f)"/><path d="M200 82 Q208 94 200 106 Q192 94 200 82Z" fill="#fff6dc"/>
      <path d="M0 214 q100 -24 200 -4 t200 -8 V240 H0Z" fill="#1a1630"/>`);
    }
  };
  scenes.hero = scenes.porch;
  Object.assign(scenes, (globalThis.StoaArtExt || (() => ({})))({ wrap, lg, rg, stars, column, temple, rnd, marble, waves }));

  // Philosopher busts (stylised, not likenesses)
  function bust(o = {}) {
    const id = nid(), hue = o.hue ?? 40, hair = o.hair || "short", beard = o.beard || "none";
    const bg1 = `hsl(${hue} 42% 28%)`, bg2 = `hsl(${(hue + 30) % 360} 40% 12%)`;
    const hairSvg = {
      bald: `<path d="M36 58 Q34 40 60 34 Q86 40 84 58 Q80 48 60 46 Q40 48 36 58Z" fill="#d9cfba" opacity=".0"/><path d="M35 62 Q33 54 36 50 M85 62 Q87 54 84 50" stroke="#8f8368" stroke-width="3" fill="none" stroke-linecap="round"/>`,
      short: `<path d="M34 62 Q30 30 60 26 Q92 30 86 62 Q82 46 66 42 Q46 42 34 62Z" fill="url(#${id}h)"/>`,
      curly: `<g fill="url(#${id}h)">${[[36, 52], [44, 38], [58, 31], [72, 36], [82, 46], [86, 60], [34, 62], [50, 44], [66, 42]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9"/>`).join("")}</g>`
    }[hair];
    const beardSvg = {
      none: "",
      short: `<path d="M36 70 Q36 96 60 98 Q84 96 84 70 Q80 84 60 86 Q40 84 36 70Z" fill="url(#${id}h)" opacity=".92"/>`,
      full: `<path d="M34 66 Q30 110 60 118 Q90 110 86 66 Q82 86 70 86 Q60 80 50 86 Q38 86 34 66Z" fill="url(#${id}h)"/><path d="M52 90 Q60 96 68 90" stroke="#8f8368" stroke-width="1.6" fill="none"/>`,
      wild: `<path d="M32 64 L30 90 L38 98 L40 112 L50 106 L60 122 L70 106 L80 112 L82 98 L90 90 L88 64 Q82 86 70 86 Q60 80 50 86 Q38 86 32 64Z" fill="url(#${id}h)"/>`
    }[beard];
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 140" role="img" aria-hidden="true" focusable="false"><defs>
      <radialGradient id="${id}b" cx=".5" cy=".4" r=".8"><stop offset="0" stop-color="${bg1}"/><stop offset="1" stop-color="${bg2}"/></radialGradient>
      <linearGradient id="${id}f" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fdf8ec"/><stop offset=".55" stop-color="#e6dcc6"/><stop offset="1" stop-color="#a79b80"/></linearGradient>
      <linearGradient id="${id}h" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#efe6d0"/><stop offset="1" stop-color="#9b8f75"/></linearGradient></defs>
      <rect width="120" height="140" rx="18" fill="url(#${id}b)"/><circle cx="60" cy="62" r="52" fill="#fff" opacity=".05"/>
      <path d="M8 140 Q8 108 44 100 L76 100 Q112 108 112 140Z" fill="url(#${id}f)"/>
      <path d="M44 100 Q60 124 76 100 M30 118 Q44 112 56 128 M90 118 Q76 112 64 128" stroke="#8f8368" stroke-width="1.6" fill="none" opacity=".7"/>
      <rect x="49" y="84" width="22" height="22" rx="6" fill="url(#${id}f)"/>
      <ellipse cx="34" cy="64" rx="4" ry="8" fill="url(#${id}f)"/><ellipse cx="86" cy="64" rx="4" ry="8" fill="url(#${id}f)"/>
      <ellipse cx="60" cy="60" rx="26" ry="33" fill="url(#${id}f)"/>
      ${hairSvg}
      <path d="M44 56 Q50 52 56 56 M64 56 Q70 52 76 56" stroke="#7a6f58" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <path d="M47 61 Q51 59 55 61 M65 61 Q69 59 73 61" stroke="#9b8f75" stroke-width="1.4" fill="none"/>
      <path d="M60 60 L57 74 Q60 77 63 74" stroke="#9b8f75" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      ${beardSvg}
      <path d="M52 82 Q60 85 68 82" stroke="#7a6f58" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      ${o.laurel ? `<path d="M34 46 Q60 24 86 46" stroke="#d8b46a" stroke-width="3" fill="none"/>` : ""}
      <rect width="120" height="140" rx="18" fill="none" stroke="#d8b46a" stroke-opacity=".5"/></svg>`;
  }

  // Line icons (24x24)
  const P = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
    path: '<path d="M4 20h4v-5h4v-5h4V5h4"/><path d="M4 20h16"/>',
    sos: '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M12 8v5M12 16v.5"/>',
    practice: '<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>',
    library: '<path d="M4 21h16M6 21V8m4 13V8m4 13V8m4 13V8M3 8l9-5 9 5z"/>',
    gear: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/>',
    flame: '<path d="M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>',
    wave: '<path d="M2 9c3-3 5 3 8 0s5 3 8 0 3 0 4 0M2 15c3-3 5 3 8 0s5 3 8 0 3 0 4 0"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    anchor: '<circle cx="12" cy="5" r="2"/><path d="M12 7v14M5 12H3a9 9 0 0 0 18 0h-2M8 11h8"/>',
    mirror: '<ellipse cx="12" cy="10" rx="6" ry="8"/><path d="M12 18v4M8 22h8"/>',
    stairs: '<path d="M3 20h5v-4h5v-4h5V8h3"/>',
    door: '<path d="M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17M4 21h16"/><circle cx="15" cy="12.5" r=".6" fill="currentColor"/>',
    coin: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M9.5 9.5C9.5 8 14.5 8 14.5 10s-5 2-5 4 5 2 5 .5"/>',
    people: '<circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M2 20c0-4 3-6 6-6s6 2 6 6M15 14c3 0 6 1.5 6 5"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4 7 7 0 0 0 20 14.5z"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17.5l9 5 9-5"/>',
    bolt: '<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>',
    mountain: '<path d="M2 20L9 7l4 6 3-4 6 11z"/>',
    crown: '<path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"/>',
    battery: '<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M21 10v4M7 10v4"/>',
    hourglass: '<path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9"/>',
    scales: '<path d="M12 3v18M6 21h12M4 7h16M6 7l-3 7a3 3 0 0 0 6 0zM18 7l-3 7a3 3 0 0 0 6 0z"/>',
    pause: '<circle cx="12" cy="12" r="9"/><path d="M10 9v6M14 9v6"/>',
    citadel: '<path d="M4 21V9l3 2V7l3 2V5l2-2 2 2v4l3-2v4l3-2v12zM10 21v-5h4v5"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    lens: '<circle cx="10" cy="10" r="6"/><path d="M21 21l-6-6"/>',
    storm: '<path d="M6 16a4 4 0 0 1 1-7.9A6 6 0 0 1 18.5 9 3.5 3.5 0 0 1 18 16M12 13l-2 4h3l-2 4"/>',
    grid: '<path d="M4 4h4v4H4zM10 4h4v4h-4zM16 4h4v4h-4zM4 10h4v4H4zM10 10h4v4h-4zM16 10h4v4h-4zM4 16h4v4H4zM10 16h4v4h-4zM16 16h4v4h-4z"/>',
    scroll: '<path d="M6 4h12v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-1h3M6 4a2 2 0 0 0-2 2v11M9 9h6M9 13h6"/>',
    vase: '<path d="M9 3h6M10 3v3c-3 1-4 4-4 7 0 4 2 7 6 8 4-1 6-4 6-8 0-3-1-6-4-7V3"/>',
    check: '<path d="M4 12.5l5 5 11-12"/>',
    plus: '<path d="M12 4v16M4 12h16"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    chevron: '<path d="M9 5l7 7-7 7"/>',
    star: '<path d="M12 3l2.8 5.9 6.2.9-4.5 4.4 1.1 6.2L12 17.5 6.4 20.4l1.1-6.2L3 9.8l6.2-.9z"/>',
    bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    book: '<path d="M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    flag: '<path d="M5 21V4M5 4h12l-2 4 2 4H5"/>',
    quote: '<path d="M7 7c-2 1-3 3-3 6v4h5v-5H6c0-2 1-3 2-3zM17 7c-2 1-3 3-3 6v4h5v-5h-3c0-2 1-3 2-3z"/>',
    download: '<path d="M12 3v12m0 0l-4-4m4 4l4-4M4 20h16"/>',
    upload: '<path d="M12 17V5m0 0L8 9m4-4l4 4M4 20h16"/>'
  };
  const ic = (n, s = 22, w = 1.7) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${P[n] || P.star}</svg>`;

  const scene = (name, cls = "") => { const id = nid(); const f = scenes[name] || scenes.porch; return `<div class="art ${cls}">${f(id)}</div>`; };
  const sceneSvg = name => (scenes[name] || scenes.porch)(nid());
  const laurel = (w = 120) => `<svg class="laurel" viewBox="0 0 120 20" width="${w}" height="${w / 6}" aria-hidden="true"><g fill="#d8b46a">${[0, 1, 2, 3, 4].map(i => `<ellipse cx="${52 - i * 9}" cy="${10 + (i % 2 ? 2 : -2)}" rx="6" ry="2.6" transform="rotate(${-20 + i * 8} ${52 - i * 9} 10)"/>`).join("")}${[0, 1, 2, 3, 4].map(i => `<ellipse cx="${68 + i * 9}" cy="${10 + (i % 2 ? 2 : -2)}" rx="6" ry="2.6" transform="rotate(${20 - i * 8} ${68 + i * 9} 10)"/>`).join("")}</g><circle cx="60" cy="10" r="2.4" fill="#f1d28a"/></svg>`;
  const ring = (pct, size = 64, w = 6, color = "var(--gold)") => { const r = (size - w) / 2, c = 2 * Math.PI * r; return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--line)" stroke-width="${w}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${(c * pct).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>`; };

  return { scene, sceneSvg, bust, ic, laurel, ring, scenes, icons: P };
})();
