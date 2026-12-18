// Extra original SVG scenes for the wider library. Loaded before art.js, which passes in its drawing helpers.
globalThis.StoaArtExt = h => {
  const { wrap, lg, rg, stars, column, temple, rnd, marble, waves } = h;
  const sky = (id, stops) => `<defs>${lg(id + "s", stops)}</defs><rect width="400" height="240" fill="url(#${id}s)"/>`;
  const hills = (y, col, seed, amp = 22, op = 1) => { const r = rnd(seed); let d = `M0 ${y}`; for (let x = 0; x <= 400; x += 50) d += ` L${x} ${(y - r() * amp).toFixed(1)}`; return `<path d="${d} V240 H0Z" fill="${col}" opacity="${op}"/>`; };
  const disc = (id, cx, cy, r, c1, c2) => `<defs>${rg(id + "d", [[0, c1, 1], [.4, c2, .55], [1, c2, 0]])}</defs><circle cx="${cx}" cy="${cy}" r="${r * 3}" fill="url(#${id}d)"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="${c1}"/>`;
  const person = (x, y, s, col) => `<g fill="${col}"><circle cx="${x}" cy="${y - 26 * s}" r="${6 * s}"/><path d="M${x - 11 * s} ${y} Q${x - 9 * s} ${y - 20 * s} ${x} ${y - 20 * s} Q${x + 9 * s} ${y - 20 * s} ${x + 11 * s} ${y}Z"/></g>`;
  const gold = "#d8b46a";
  const pawn = (x, y, s, c) => `<g fill="${c}"><circle cx="${x}" cy="${y - 30 * s}" r="${6 * s}"/><path d="M${x - 6 * s} ${y - 24 * s} h${12 * s} l${3 * s} ${18 * s} h${-18 * s}z"/><rect x="${x - 10 * s}" y="${y - 6 * s}" width="${20 * s}" height="${6 * s}" rx="2"/></g>`;
  const king = (x, y, s, c) => `<g fill="${c}"><rect x="${x - 1.6 * s}" y="${y - 58 * s}" width="${3.2 * s}" height="${12 * s}"/><rect x="${x - 6 * s}" y="${y - 54 * s}" width="${12 * s}" height="${3.2 * s}"/><path d="M${x - 8 * s} ${y - 44 * s} Q${x} ${y - 52 * s} ${x + 8 * s} ${y - 44 * s} L${x + 12 * s} ${y - 18 * s} h${-24 * s}z"/><path d="M${x - 14 * s} ${y - 18 * s} h${28 * s} l${4 * s} ${14 * s} h${-36 * s}z"/><rect x="${x - 19 * s}" y="${y - 4 * s}" width="${38 * s}" height="${5 * s}" rx="2"/></g>`;
  return {
    agora(id) {
      return wrap(`${sky(id, [[0, "#1c2a55"], [.5, "#b4607a"], [1, "#f4c27a"]])}${stars(30, 5, 400, 90)}${disc(id, 292, 132, 20, "#fff1c9", "#ffd08a")}
      ${hills(168, "#6a4d6e", 9, 24, .8)}${temple(110, 170, 118, 76, "#e9dcc2", 5)}
      <rect y="170" width="400" height="70" fill="#4b3a50"/><rect y="170" width="400" height="3" fill="#f3d9a4" opacity=".6"/>
      ${person(220, 214, 1.5, "#1d1830")}${person(262, 216, 1.4, "#241b36")}${person(180, 218, 1.3, "#1a142b")}
      <path d="M-4 0 V240" stroke="none"/>${column(18, 0, 240, 26, `url(#${id}m)`)}${column(382, 0, 240, 26, `url(#${id}m)`)}<defs>${marble(id + "m")}</defs>`);
    },
    balance(id) {
      return wrap(`${sky(id, [[0, "#0e3a45"], [.55, "#4f8f8c"], [1, "#e9d9a5"]])}${disc(id, 320, 70, 18, "#fff6d6", "#ffe39a")}${hills(190, "#2f6a66", 3, 20, .8)}
      <rect y="196" width="400" height="44" fill="#1d4b4c"/>
      <rect x="196" y="70" width="8" height="126" fill="${gold}"/><circle cx="200" cy="66" r="9" fill="${gold}"/><path d="M178 196 h44 l-6 -12 h-32z" fill="#b4863a"/>
      <g transform="rotate(-5 200 80)"><rect x="90" y="77" width="220" height="5" rx="2.5" fill="${gold}"/>
      <path d="M100 82 L72 148 M100 82 L128 148 M300 82 L272 148 M300 82 L328 148" stroke="#e7cf93" stroke-width="1.2" fill="none"/>
      <path d="M68 148 h64 q-4 20 -32 20 q-28 0 -32 -20z" fill="${gold}"/><path d="M268 148 h64 q-4 20 -32 20 q-28 0 -32 -20z" fill="${gold}"/>
      <path d="M296 146 q10 -34 32 -34 q-8 18 -32 34z" fill="#f8f2e0"/><path d="M100 146 q-18 0 -22 -10 q4 -8 14 -8 q10 0 14 8z" fill="#cdbfa0" transform="translate(6 4)"/></g>`);
    },
    garden(id) {
      const tree = (x, y, s, c) => `<rect x="${x - 3 * s}" y="${y - 28 * s}" width="${6 * s}" height="${28 * s}" fill="#3b2c1f"/><circle cx="${x}" cy="${y - 38 * s}" r="${20 * s}" fill="${c}"/><circle cx="${x - 14 * s}" cy="${y - 28 * s}" r="${13 * s}" fill="${c}"/><circle cx="${x + 14 * s}" cy="${y - 28 * s}" r="${13 * s}" fill="${c}"/>`;
      return wrap(`${sky(id, [[0, "#3b4f8a"], [.55, "#e59a6a"], [1, "#f9d68b"]])}${disc(id, 90, 128, 22, "#fff3c4", "#ffc978")}${hills(160, "#4e7a5a", 4, 20, .85)}
      <rect y="162" width="400" height="78" fill="#3f6b4a"/>${tree(300, 176, 1.6, "#2f6a46")}${tree(360, 182, 1.1, "#3c7a50")}${tree(40, 180, 1.3, "#2f6a46")}
      <path d="M150 240 Q190 200 240 170" stroke="#e8d3a2" stroke-width="22" fill="none" opacity=".75"/>
      <rect x="168" y="168" width="52" height="5" fill="#8a5d34"/><rect x="172" y="173" width="4" height="18" fill="#6e4726"/><rect x="212" y="173" width="4" height="18" fill="#6e4726"/>
      <circle cx="182" cy="162" r="6" fill="#d95f43"/><circle cx="194" cy="163" r="5.5" fill="#e7a23a"/><circle cx="205" cy="162" r="5" fill="#9ac24f"/>
      ${Array.from({ length: 16 }, (_, i) => `<circle cx="${20 + i * 24}" cy="${214 + (i % 3) * 6}" r="2.4" fill="${["#f7e08e", "#f2a1b6", "#fff"][i % 3]}"/>`).join("")}`);
    },
    lantern(id) {
      return wrap(`${sky(id, [[0, "#05070f"], [1, "#1b1d35"]])}${stars(70, 21, 400, 140)}
      <rect y="196" width="400" height="44" fill="#201c2b"/>${Array.from({ length: 12 }, (_, i) => `<ellipse cx="${20 + i * 34}" cy="${210 + (i % 2) * 10}" rx="14" ry="5" fill="#2c2639"/>`).join("")}
      <defs>${rg(id + "g", [[0, "#ffe9a8", .95], [.35, "#f7b955", .45], [1, "#f7b955", 0]])}</defs><circle cx="230" cy="140" r="120" fill="url(#${id}g)"/>
      <path d="M76 196 Q58 150 80 120 L84 100 h40 l4 20 Q150 150 128 196Z" fill="#7c4a2d"/><ellipse cx="104" cy="100" rx="22" ry="6" fill="#5c3320"/><path d="M80 140 Q104 150 128 140" stroke="#a96b43" stroke-width="3" fill="none"/>
      <g transform="translate(236 132)"><rect x="-9" y="-6" width="18" height="26" rx="3" fill="#ffe9a8"/><rect x="-11" y="-10" width="22" height="5" fill="#8a5d34"/><rect x="-11" y="20" width="22" height="5" fill="#8a5d34"/><path d="M-5 -10 q5 -14 10 0" stroke="#8a5d34" fill="none" stroke-width="1.6"/></g>
      <path d="M180 196 q4 -48 20 -62 q8 -6 10 4 l14 -2" stroke="#0a0814" stroke-width="10" stroke-linecap="round" fill="none"/>${person(190, 198, 2.2, "#0a0814")}`);
    },
    mountain(id) {
      const peak = (x, y, w, c, o) => `<path d="M${x - w} 240 L${x} ${y} L${x + w} 240Z" fill="${c}" opacity="${o}"/>`;
      return wrap(`${sky(id, [[0, "#d9e3df"], [.7, "#f0ead7"], [1, "#e8dcc0"]])}${disc(id, 292, 62, 20, "#fffdf2", "#fff6cf")}
      ${peak(90, 70, 130, "#9fb5b0", .55)}${peak(250, 92, 140, "#7f9a96", .6)}${peak(370, 60, 110, "#5d7d79", .7)}${peak(180, 120, 130, "#4a6764", .8)}
      <rect y="150" width="400" height="30" fill="#f4efe0" opacity=".55"/>
      <path d="M0 240 Q120 170 230 196 T400 180 V240Z" fill="#2c4440"/>
      ${[0, 1, 2, 3].map(i => `<path d="M${60 + i * 26} ${206 - (i % 2) * 8} l-9 22 h18z M${60 + i * 26} ${192 - (i % 2) * 8} l-7 20 h14z" fill="#1b2d2a"/>`).join("")}
      <path d="M10 232 Q60 214 120 226 T240 214" stroke="#f0ead7" stroke-width="3" fill="none" opacity=".6"/>`);
    },
    lotus(id) {
      const petal = (cx, cy, rot, c1, c2, s = 1) => `<path d="M0 0 Q${-14 * s} ${-22 * s} 0 ${-48 * s} Q${14 * s} ${-22 * s} 0 0Z" transform="translate(${cx} ${cy}) rotate(${rot})" fill="url(#${id}${c2})"/>`;
      return wrap(`${sky(id, [[0, "#1d2a5a"], [.5, "#d9759a"], [1, "#fbd59a"]])}${disc(id, 200, 108, 22, "#fff3c9", "#ffcf8f")}
      <defs>${lg(id + "p", [[0, "#fff1f4"], [1, "#e56d9d"]])}${lg(id + "q", [[0, "#ffd9e6"], [1, "#c04c82"]])}${lg(id + "w", [[0, "#34527a"], [1, "#122038"]])}</defs>
      <rect y="132" width="400" height="108" fill="url(#${id}w)"/>
      ${[0, 1, 2, 3].map(i => `<ellipse cx="200" cy="${150 + i * 18}" rx="${60 + i * 50}" ry="${6 + i * 2}" fill="none" stroke="#e7f0ff" stroke-opacity="${.3 - i * .06}"/>`).join("")}
      ${[[70, 188, .8], [330, 200, .9], [140, 218, .7]].map(([x, y, s]) => `<ellipse cx="${x}" cy="${y}" rx="${34 * s}" ry="${9 * s}" fill="#2a6a52"/>`).join("")}
      ${[-60, -36, 36, 60].map(r => petal(200, 190, r, "", "q", 1.05)).join("")}${[-24, 0, 24].map(r => petal(200, 190, r, "", "p", 1.25)).join("")}
      <ellipse cx="200" cy="191" rx="9" ry="4" fill="#f7d36f"/>`);
    },
    chariot(id) {
      const wheel = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${gold}" stroke-width="4"/><circle cx="${cx}" cy="${cy}" r="${r * .2}" fill="${gold}"/>${Array.from({ length: 16 }, (_, i) => { const a = i * Math.PI / 8; return `<line x1="${cx + r * .2 * Math.cos(a)}" y1="${cy + r * .2 * Math.sin(a)}" x2="${cx + r * Math.cos(a)}" y2="${cy + r * Math.sin(a)}" stroke="${gold}" stroke-width="1.6"/>`; }).join("")}`;
      const rays = Array.from({ length: 18 }, (_, i) => { const a = (i * 10 - 90) * Math.PI / 180; return `<path d="M200 168 L${200 + 340 * Math.cos(a - .03)} ${168 + 340 * Math.sin(a - .03)} L${200 + 340 * Math.cos(a + .03)} ${168 + 340 * Math.sin(a + .03)}Z" fill="#ffe3a1" opacity=".16"/>`; }).join("");
      return wrap(`${sky(id, [[0, "#3a1c3f"], [.5, "#d2603f"], [1, "#fcd37d"]])}${rays}${disc(id, 200, 168, 30, "#fff6d0", "#ffd37a")}${hills(178, "#4a2a3e", 6, 24, .9)}
      <rect y="186" width="400" height="54" fill="#2a1830"/>
      <g transform="translate(0 6)">${wheel(158, 188, 26)}<path d="M120 170 h112 l8 -22 h-28 l-8 22 M232 170 l30 -6 v-16" stroke="${gold}" stroke-width="5" fill="none" stroke-linecap="round"/><rect x="122" y="150" width="86" height="22" rx="4" fill="#7a2f2f"/><path d="M262 148 q22 -8 40 6 q-6 14 -40 14z" fill="#e8d3a2"/></g>
      <path d="M312 120 v68" stroke="#d8b46a" stroke-width="2"/><path d="M312 122 h30 l-8 8 l8 8 h-30z" fill="#d94f3a"/><path d="M60 128 v60" stroke="#d8b46a" stroke-width="2"/><path d="M60 130 h28 l-7 7 l7 7 h-28z" fill="#e7a23a"/>`);
    },
    peak(id) {
      return wrap(`${sky(id, [[0, "#070b1e"], [.6, "#2a3466"], [1, "#e8a46e"]])}${stars(70, 13, 400, 120)}
      <path d="M-10 240 L130 130 L190 170 L260 52 L330 150 L410 110 V240Z" fill="#26304f"/>
      <path d="M260 52 L222 112 L246 106 L262 128 L284 104 L300 112Z" fill="#f4f1ea"/>
      <path d="M-10 240 L120 150 L170 186 L230 150 L300 200 L410 150 V240Z" fill="#161c36"/>
      <path d="M30 238 L96 214 L140 224 L196 198 L226 176 L246 148 L258 118" stroke="#f1d28a" stroke-width="2.4" stroke-dasharray="2 5" fill="none" stroke-linecap="round"/>
      <path d="M260 52 v-24" stroke="#d8b46a" stroke-width="2"/><path d="M260 28 l22 7 l-22 7z" fill="#e65f43"/>`);
    },
    network(id) {
      const pts = [[200, 120], [92, 70], [310, 64], [60, 160], [338, 168], [150, 196], [260, 200], [200, 36], [120, 126], [286, 122]];
      const edges = [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [0, 9], [1, 3], [2, 4], [5, 6], [1, 7], [2, 7], [8, 3], [9, 4], [8, 1], [9, 2]];
      return wrap(`<defs>${rg(id + "b", [[0, "#1d2a63"], [1, "#05081c"]], .5, .45, .85)}${rg(id + "h", [[0, "#ffe9a8", 1], [1, "#ffbf5a", 0]])}</defs><rect width="400" height="240" fill="url(#${id}b)"/>${stars(60, 17, 400, 240)}
      ${edges.map(([a, b]) => `<line x1="${pts[a][0]}" y1="${pts[a][1]}" x2="${pts[b][0]}" y2="${pts[b][1]}" stroke="#9fb4ff" stroke-opacity=".45" stroke-width="1.3"/>`).join("")}
      <circle cx="200" cy="120" r="46" fill="url(#${id}h)"/>
      ${pts.map(([x, y], i) => i ? `<g><circle cx="${x}" cy="${y - 6}" r="6" fill="#dfe7ff"/><path d="M${x - 10} ${y + 10} Q${x} ${y - 6} ${x + 10} ${y + 10}Z" fill="#dfe7ff"/></g>` : `<g><circle cx="${x}" cy="${y - 8}" r="8" fill="#ffe9a8"/><path d="M${x - 14} ${y + 14} Q${x} ${y - 8} ${x + 14} ${y + 14}Z" fill="#ffe9a8"/></g>`).join("")}`);
    },
    mirror(id) {
      return wrap(`${sky(id, [[0, "#2b1b3d"], [1, "#6b3f5a"]])}<defs>${lg(id + "g", [[0, "#cfe3f5"], [1, "#5d7ba8"]])}${lg(id + "f", [[0, "#f6e3a3"], [1, "#a47a2d"]])}</defs>
      <ellipse cx="200" cy="124" rx="86" ry="106" fill="url(#${id}f)"/><ellipse cx="200" cy="124" rx="74" ry="94" fill="url(#${id}g)"/>
      <path d="M130 70 Q160 40 206 50 L140 150Z" fill="#fff" opacity=".18"/>
      <g fill="#1d1630"><circle cx="176" cy="104" r="22"/><path d="M130 190 Q132 140 176 138 Q220 140 222 190Z"/></g>
      <g fill="#f5d98a" opacity=".85"><circle cx="228" cy="100" r="20"/><path d="M186 190 Q188 138 228 136 Q268 138 270 190Z"/></g>
      <path d="M154 102 q4 -14 22 -14" stroke="#6b3f5a" stroke-width="2" fill="none"/>
      <rect x="150" y="224" width="100" height="8" rx="3" fill="#a47a2d"/>`);
    },
    bridge(id) {
      return wrap(`${sky(id, [[0, "#1b2a5e"], [.5, "#c76a77"], [1, "#f6c47e"]])}${disc(id, 200, 118, 18, "#fff1c4", "#ffd38a")}${hills(142, "#2d2f5c", 8, 30, .9)}
      <rect y="170" width="400" height="70" fill="#17234a"/><path d="M0 190 q50 -8 100 0 t100 0 t100 0 t100 0" stroke="#7fa0d8" stroke-opacity=".5" fill="none" stroke-width="1.6"/><path d="M0 210 q50 -8 100 0 t100 0 t100 0 t100 0" stroke="#7fa0d8" stroke-opacity=".35" fill="none" stroke-width="1.4"/>
      <path d="M-4 150 H100 L112 176 H-4Z M404 150 H300 L288 176 H404Z" fill="#403a58"/>
      <path d="M60 148 Q200 80 340 148 V162 Q200 100 60 162Z" fill="#e0cba3"/><path d="M92 162 Q200 102 308 162 V150 Q200 90 92 150Z" fill="#b89f78"/>
      <path d="M96 164 Q200 66 304 164" stroke="#e0cba3" stroke-width="12" fill="none"/>
      <path d="M130 156 Q200 100 270 156 V170 H130Z" fill="#17234a"/>
      ${[110, 150, 200, 250, 290].map((x, i) => `<circle cx="${x}" cy="${i % 2 ? 104 : 118}" r="2.4" fill="#ffe3a1"/>`).join("")}`);
    },
    door(id) {
      return wrap(`<defs>${lg(id + "w", [[0, "#2a2438"], [1, "#171322"]])}${lg(id + "l", [[0, "#ffe9b0", .95], [1, "#ffcb6a", 0]], 0, 0, 0, 1)}${rg(id + "g", [[0, "#fff3c4", 1], [1, "#ffcb6a", 0]])}</defs>
      <rect width="400" height="240" fill="url(#${id}w)"/><rect y="186" width="400" height="54" fill="#120e1c"/>
      <path d="M150 186 L250 186 L330 240 L70 240Z" fill="url(#${id}l)"/>
      <rect x="148" y="40" width="104" height="148" fill="#fff3c4"/><rect x="148" y="40" width="104" height="148" fill="url(#${id}g)" opacity=".7"/>
      <path d="M148 40 L108 52 V198 L148 188Z" fill="#7a4a2d"/><path d="M148 40 L108 52 V198 L148 188Z" fill="none" stroke="#d8b46a" stroke-width="2"/>
      <circle cx="116" cy="124" r="3.4" fill="${gold}"/><rect x="140" y="30" width="120" height="12" fill="#3b2a2f"/><rect x="138" y="186" width="124" height="8" fill="#3b2a2f"/>
      <g fill="#0b0813"><circle cx="212" cy="140" r="9"/><path d="M194 190 Q196 150 212 150 Q228 150 230 190Z"/></g>`);
    },
    citadel(id) {
      const tower = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#5b4a4e"/>${Array.from({ length: Math.floor(w / 8) }, (_, i) => `<rect x="${x + 1 + i * 8}" y="${y - 6}" width="5" height="7" fill="#5b4a4e"/>`).join("")}<rect x="${x + w / 2 - 3}" y="${y + 14}" width="6" height="12" rx="3" fill="#2a1d24"/>`;
      return wrap(`${sky(id, [[0, "#2a1b44"], [.5, "#d2603f"], [1, "#fbd078"]])}${disc(id, 90, 130, 20, "#fff0c4", "#ffc978")}${hills(176, "#4a2c40", 5, 26, .9)}
      <path d="M130 176 L130 112 H280 V176Z" fill="#6b575a"/>${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17].map(i => `<rect x="${132 + i * 8.4}" y="104" width="5" height="9" fill="#6b575a"/>`).join("")}
      ${tower(108, 88, 36, 90)}${tower(268, 88, 36, 90)}${tower(172, 66, 56, 110)}
      <path d="M186 176 v-26 q14 -16 28 0 v26z" fill="#1a1020"/>
      <path d="M200 66 v-26" stroke="${gold}" stroke-width="2"/><path d="M200 40 h24 l-6 7 l6 7 h-24z" fill="#e65f43"/>
      <rect y="176" width="400" height="64" fill="#2b1a2c"/><path d="M150 240 Q200 190 250 240" fill="#4a3340"/>`);
    },
    chess(id) {
      return wrap(`${sky(id, [[0, "#13172e"], [1, "#2b2146"]])}<defs>${rg(id + "g", [[0, "#ffe3a1", .5], [1, "#ffe3a1", 0]])}</defs><ellipse cx="200" cy="120" rx="190" ry="110" fill="url(#${id}g)"/>
      <g transform="translate(200 214)">${Array.from({ length: 8 }, (_, r) => Array.from({ length: 8 }, (_, c) => { const y0 = -r * 14, x0 = (c - 4) * (64 - r * 3.6), w = 64 - r * 3.6, w1 = 64 - (r + 1) * 3.6; const xa = (c - 4) * (64 - r * 3.6) + 0, p = `${x0},${y0} ${x0 + w},${y0} ${(c - 4) * w1 + w1},${y0 - 14} ${(c - 4) * w1},${y0 - 14}`; return `<polygon points="${p}" fill="${(r + c) % 2 ? "#e9dcc2" : "#2c2940"}"/>`; }).join("")).join("")}</g>
      ${king(200, 176, 1.15, "#f4e6c2")}${pawn(140, 188, 1.3, "#f4e6c2")}${pawn(262, 190, 1.2, "#f4e6c2")}${pawn(100, 150, .8, "#14122a")}${pawn(300, 148, .8, "#14122a")}${king(240, 128, .6, "#14122a")}`);
    },
    banners(id) {
      const flag = (x, y, c, s = 1) => `<path d="M${x} ${y} v${120 * s}" stroke="#2a1d22" stroke-width="3"/><path d="M${x} ${y} q${22 * s} ${-8 * s} ${44 * s} 0 q${-8 * s} ${14 * s} 0 ${28 * s} q${-22 * s} ${8 * s} ${-44 * s} 0z" fill="${c}"/><circle cx="${x + 22 * s}" cy="${y + 14 * s}" r="${6 * s}" fill="#fcd37d" opacity=".9"/>`;
      return wrap(`${sky(id, [[0, "#2a1020"], [.55, "#b8423f"], [1, "#f6b66a"]])}${disc(id, 300, 140, 26, "#ffe7a8", "#ffa85a")}${hills(160, "#3a1c2c", 4, 30, .9)}${hills(184, "#24101c", 12, 22)}
      ${flag(80, 74, "#c7352f", 1.2)}${flag(180, 90, "#e3a23b", 1)}${flag(300, 70, "#c7352f", 1.3)}
      ${Array.from({ length: 12 }, (_, i) => `<path d="M${20 + i * 33} 236 v-${40 + (i % 3) * 10}" stroke="#12080f" stroke-width="2.4"/><path d="M${20 + i * 33} ${196 - (i % 3) * 10} l-3 8 h6z" fill="#12080f"/>`).join("")}
      <rect y="214" width="400" height="26" fill="#12080f"/>`);
    },
    scales(id) {
      return wrap(`${sky(id, [[0, "#1b2442"], [.6, "#5d6a8f"], [1, "#e9dfc7"]])}<defs>${marble(id + "m")}</defs>
      ${[40, 120, 280, 360].map(x => column(x, 34, 200, 30, `url(#${id}m)`)).join("")}
      <rect x="0" y="22" width="400" height="14" fill="url(#${id}m)"/><rect y="200" width="400" height="40" fill="#b3a78d"/><rect y="200" width="400" height="3" fill="#fff6dc" opacity=".6"/>
      <rect x="197" y="70" width="6" height="128" fill="${gold}"/><circle cx="200" cy="64" r="8" fill="${gold}"/><path d="M180 198 h40 l-5 -10 h-30z" fill="#b4863a"/>
      <rect x="110" y="76" width="180" height="5" rx="2.5" fill="${gold}"/><path d="M122 80 L100 134 M122 80 L144 134 M278 80 L256 134 M278 80 L300 134" stroke="#e7cf93" stroke-width="1.2" fill="none"/>
      <path d="M96 134 h52 q-3 16 -26 16 q-23 0 -26 -16z M252 134 h52 q-3 16 -26 16 q-23 0 -26 -16z" fill="${gold}"/>`);
    },
    quill(id) {
      return wrap(`<defs>${rg(id + "g", [[0, "#ffd88a", .9], [1, "#ffd88a", 0]], .72, .3, .6)}${lg(id + "p", [[0, "#f3e7c9"], [1, "#d6c39a"]])}${lg(id + "f", [[0, "#fff"], [1, "#8aa0c8"]], 0, 0, 1, 1)}</defs>
      <rect width="400" height="240" fill="#1a1426"/><rect width="400" height="240" fill="url(#${id}g)"/>
      <rect x="40" y="70" width="230" height="148" rx="6" fill="url(#${id}p)"/>${Array.from({ length: 9 }, (_, i) => `<rect x="60" y="${92 + i * 14}" width="${150 + ((i * 37) % 50)}" height="3" rx="1.5" fill="#6d5a3a" opacity=".55"/>`).join("")}
      <rect x="280" y="170" width="46" height="48" rx="8" fill="#2b2b47"/><rect x="288" y="160" width="30" height="12" rx="3" fill="#44446a"/>
      <path d="M298 164 C360 120 346 54 372 26 C324 52 296 96 298 164Z" fill="url(#${id}f)"/><path d="M298 164 L304 110" stroke="#d8b46a" stroke-width="1.4"/>
      <rect x="338" y="168" width="8" height="26" fill="#f1e4bd"/><path d="M342 150 q6 10 0 18 q-6 -8 0 -18z" fill="#ffd36a"/>`);
    },
    brain(id) {
      const ns = [[150, 92], [186, 74], [220, 88], [250, 110], [214, 126], [172, 120], [140, 134], [190, 156], [236, 150]];
      const es = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [5, 6], [5, 7], [4, 8], [7, 8], [1, 5], [2, 4], [6, 7]];
      return wrap(`<defs>${rg(id + "b", [[0, "#2a2f7a"], [1, "#070a22"]], .5, .45, .9)}${lg(id + "h", [[0, "#6c7bd8", .35], [1, "#2a2f7a", .2]])}</defs><rect width="400" height="240" fill="url(#${id}b)"/>${stars(50, 3, 400, 240)}
      <path d="M126 196 C108 160 106 120 124 90 C140 56 186 44 224 54 C268 66 290 100 280 140 C276 156 262 160 258 172 L258 196 L226 196 L226 178 C200 184 170 180 156 196Z" fill="url(#${id}h)" stroke="#a9b7ff" stroke-opacity=".6" stroke-width="2"/>
      ${es.map(([a, b]) => `<line x1="${ns[a][0]}" y1="${ns[a][1]}" x2="${ns[b][0]}" y2="${ns[b][1]}" stroke="#ffe3a1" stroke-opacity=".65" stroke-width="1.4"/>`).join("")}
      ${ns.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 4 : 6}" fill="#ffe9a8"/>`).join("")}
      <path d="M296 70 l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4 l10 -4z" fill="#ffe9a8" opacity=".8"/>`);
    },
    compass(id) {
      const pt = (a, l, c) => `<path d="M200 120 L${200 + 14 * Math.cos(a + 1.57)} ${120 + 14 * Math.sin(a + 1.57)} L${200 + l * Math.cos(a)} ${120 + l * Math.sin(a)} L${200 + 14 * Math.cos(a - 1.57)} ${120 + 14 * Math.sin(a - 1.57)}Z" fill="${c}"/>`;
      return wrap(`${sky(id, [[0, "#102a44"], [1, "#274e6e"]])}${stars(40, 9, 400, 240)}${waves(176, 7, 5, "#8fb7d9", .25, 4)}
      <circle cx="200" cy="120" r="92" fill="#e9dcc2" stroke="${gold}" stroke-width="5"/><circle cx="200" cy="120" r="80" fill="none" stroke="#9a835a" stroke-width="1.2"/>
      ${Array.from({ length: 36 }, (_, i) => { const a = i * Math.PI / 18, l = i % 9 ? 5 : 11; return `<line x1="${200 + 80 * Math.cos(a)}" y1="${120 + 80 * Math.sin(a)}" x2="${200 + (80 - l) * Math.cos(a)}" y2="${120 + (80 - l) * Math.sin(a)}" stroke="#6d5a3a" stroke-width="1.2"/>`; }).join("")}
      ${pt(-.9, 66, "#c7352f")}${pt(2.24, 66, "#2a3a5a")}${pt(-2.47, 40, "#b4863a")}${pt(.67, 40, "#b4863a")}<circle cx="200" cy="120" r="6" fill="${gold}"/>`);
    },
    sunrise(id) {
      const rays = Array.from({ length: 14 }, (_, i) => { const a = (i * 180 / 13 + 180) * Math.PI / 180; return `<path d="M200 150 L${200 + 360 * Math.cos(a - .04)} ${150 + 360 * Math.sin(a - .04)} L${200 + 360 * Math.cos(a + .04)} ${150 + 360 * Math.sin(a + .04)}Z" fill="#fff1c2" opacity=".18"/>`; }).join("");
      return wrap(`${sky(id, [[0, "#6a79c4"], [.5, "#f2a58c"], [1, "#ffe3a1"]])}${rays}${disc(id, 200, 150, 32, "#fffbe8", "#ffe39a")}
      ${hills(166, "#6d9a6a", 2, 14, .9)}<rect y="166" width="400" height="74" fill="#4c7a52"/>
      ${Array.from({ length: 7 }, (_, i) => `<path d="M${-20 + i * 70} 240 L${120 - 20 + i * 70 - 130} 166" stroke="#3d6644" stroke-width="2" opacity=".5"/>`).join("")}
      <path d="M170 240 Q196 200 200 166" stroke="#e8d3a2" stroke-width="22" fill="none" opacity=".7"/>
      ${[[70, 212], [320, 206], [120, 226], [270, 224]].map(([x, y]) => `<path d="M${x} ${y} v-14 M${x} ${y - 8} q-8 -6 -10 -14 M${x} ${y - 8} q8 -6 10 -14" stroke="#9ad06a" stroke-width="2.2" fill="none" stroke-linecap="round"/>`).join("")}`);
    },
    sprout(id) {
      const coin = (x, y, w) => `<ellipse cx="${x}" cy="${y + 5}" rx="${w}" ry="${w * .3}" fill="#a07a2c"/><rect x="${x - w}" y="${y - 1}" width="${w * 2}" height="6" fill="#a07a2c"/><ellipse cx="${x}" cy="${y}" rx="${w}" ry="${w * .3}" fill="#e8c46a"/>`;
      const stack = (x, n) => Array.from({ length: n }, (_, i) => coin(x, 206 - i * 7, 22)).join("");
      return wrap(`${sky(id, [[0, "#9fd0e8"], [1, "#f4ecc8"]])}${disc(id, 330, 56, 18, "#fff6c9", "#ffe58a")}${hills(176, "#7fb26a", 3, 16, .8)}<rect y="204" width="400" height="36" fill="#6e4a2e"/><rect y="204" width="400" height="4" fill="#8a6038"/>
      ${stack(80, 2)}${stack(150, 4)}${stack(220, 6)}${stack(290, 8)}
      <path d="M290 150 v-30 M290 132 q-18 -4 -22 -22 q20 0 22 22 M290 126 q18 -4 22 -22 q-20 0 -22 22" stroke="#3f7d3a" stroke-width="2.4" fill="#6fbf5a" stroke-linecap="round"/>
      <path d="M220 164 v-18 M220 156 q-10 -2 -12 -12 q12 0 12 12 M220 152 q10 -2 12 -12 q-12 0 -12 12" stroke="#3f7d3a" stroke-width="2" fill="#6fbf5a" stroke-linecap="round"/>
      <path d="M150 178 v-10 M150 174 q-6 0 -7 -6 q7 0 7 6" stroke="#3f7d3a" stroke-width="1.8" fill="#6fbf5a"/>`);
    }
  };
};
