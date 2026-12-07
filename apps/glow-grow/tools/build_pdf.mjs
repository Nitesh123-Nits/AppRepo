// Builds playbook.pdf from js/data.js (the same content the app uses), via headless Chrome.
// Usage: node apps/glow-grow/tools/build_pdf.mjs [chrome-path]   (needs playwright-core)
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(`${APP}/js/data.js`, "utf8"), ctx);
const GG = ctx.window.GG;
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const refN = Object.fromEntries(GG.refs.map((r, i) => [r.id, i + 1]));
const cite = h => h.replace(/\[\[([\w-]+)\]\]/g, (_, id) => refN[id] ? `<sup><a href="#ref-${refN[id]}">${refN[id]}</a></sup>` : "");
const AREA = { hair: "Hair", beard: "Beard", skin: "Skin", life: "Lifestyle" };
const DOWN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const chapters = [];
const ch = (id, title, kicker, body) => { chapters.push({ id, title, kicker }); return `<section class="chapter" id="${id}"><div class="ch-head"><div class="kicker">${kicker}</div><h1>${title}</h1></div>${body}</section>`; };

const days = t => t.days ? t.days.map(d => DOWN[d]).join(", ") : "Daily";
const when = t => [t.fromWeek ? `from week ${t.fromWeek}` : "", t.untilWeek ? `weeks 1–${t.untilWeek}` : "", t.flag ? "only if prescribed" : "", t.optional ? "optional" : ""].filter(Boolean).join(" · ");
const slotTable = sl => {
  const ts = GG.tasks.filter(t => t.slot === sl.id && t.id !== "m-vitc2");
  const mins = ts.filter(t => !t.optional && !t.flag).reduce((a, t) => a + (t.mins || 0), 0);
  return `<h3>${sl.name} <span class="muted">· ${sl.when} · ≈ ${mins || "a few"} min</span></h3><table class="rt"><tr><th style="width:30%">Step</th><th style="width:14%">Area</th><th style="width:16%">When</th><th>How</th></tr>${ts.map(t => `<tr><td><b>${esc(t.title)}</b></td><td><span class="dot d-${t.area}"></span>${AREA[t.area]}</td><td>${days(t)}${when(t) ? `<br><span class="muted">${when(t)}</span>` : ""}</td><td>${esc(t.how)}</td></tr>`).join("")}</table>`;
};
const guideChapter = (key, kicker) => { const g = GG.guide[key]; return ch(`ch-${key}`, g.title, kicker, `<p class="lead">${esc(g.intro)}</p>${g.sections.map(s => `<h2 id="${s.id}">${esc(s.title)}</h2><div class="prose">${cite(s.html)}</div>`).join("")}`); };
const prodTable = area => GG.products.filter(p => p.area === area).map(p => `<div class="prod"><div class="ph"><div><span class="cat">${esc(p.cat)}</span><b>${esc(p.name)}</b></div><div class="pr">${esc(p.price)}<br><span class="tag ${p.type}">${p.type === "treatment" ? "Medical — dermatologist" : "Cosmetic"}</span></div></div>
<dl><dt>Ingredients</dt><dd>${esc(p.ingredients)}</dd><dt>What it does</dt><dd>${cite(esc(p.does))}</dd><dt>How to use</dt><dd>${esc(p.how)}</dd><dt>Frequency</dt><dd>${esc(p.freq)}</dd><dt>Who</dt><dd>${esc(p.who)}</dd><dt>Budget</dt><dd>${esc(p.budget)}</dd>${p.premium && p.premium !== "—" ? `<dt>Premium</dt><dd>${esc(p.premium)}</dd>` : ""}</dl></div>`).join("");
const sheet = (title, cols, rows, note = "") => `<h3>${title}</h3><table class="track"><tr>${cols.map(c => `<th>${c}</th>`).join("")}</tr>${Array.from({ length: rows }, (_, i) => `<tr>${cols.map((c, j) => `<td>${j === 0 && /Month/.test(cols[0]) ? i + 1 : ""}</td>`).join("")}</tr>`).join("")}</table>${note ? `<p class="muted small">${note}</p>` : ""}`;

const body = [
  ch("ch-profile", "Your Profile & Goals", "Chapter 1", `
<p class="lead">Everything in this playbook is built around the profile below. It is your plan, not a generic one — but it is still not a diagnosis.</p>
<div class="cards3">
<div class="pc g"><h3>Hair</h3><ul><li>Was considerably denser</li><li>Heavy hair fall after moving to a city</li><li>Visibly reduced density</li><li>Dry, rough texture; normal scalp</li><li><b>Goal:</b> regain as much density as medically possible; stronger, shinier hair</li></ul></div>
<div class="pc b"><h3>Beard</h3><ul><li>Good growth on the chin</li><li>Sparse, patchy cheeks</li><li><b>Goal:</b> fuller, more even beard</li></ul></div>
<div class="pc s"><h3>Skin</h3><ul><li>Healthier skin, natural glow</li><li>Brighter, even tone; better texture and hydration</li><li>Less dullness; protection from tanning</li><li><b>No bleaching</b> — healthy natural tone</li></ul></div></div>
<h2>How to use this playbook with the app</h2>
<ol><li>Open <b>Glow &amp; Grow</b> every morning: the <i>Today</i> screen shows exactly what's due, with the same steps as Chapter 6.</li><li>Follow the <b>phases</b>: actives are introduced one at a time over the first 5 weeks.</li><li>Log a <b>monthly progress entry</b> on the first Sunday (photos + six scores).</li><li>Book a <b>dermatologist visit</b> early (see the hair chapter) — especially before any medicine.</li><li>Use this PDF as your reference: tap any blue number to jump to its source.</li></ol>
<h2>The 60-second summary</h2>
<table><tr><th>Area</th><th>What will make the biggest difference</th></tr>
<tr><td><b>Hair</b></td><td>Get the cause checked (pattern loss vs shedding vs deficiency vs thyroid). Gentle routine + conditioner for dryness. Minoxidil only if a dermatologist confirms pattern loss.</td></tr>
<tr><td><b>Beard</b></td><td>Patience (beards mature into the 30s), even length, brushing and smart shaping. Off-label minoxidil only after a dermatologist's assessment.</td></tr>
<tr><td><b>Skin</b></td><td>SPF 50 PA++++ every single morning, gentle cleanser, moisturiser; vitamin C, niacinamide and retinol introduced slowly.</td></tr>
<tr><td><b>Body</b></td><td>Protein at each meal, iron/B12/vitamin D checked if hair loss is significant, 7–8 h sleep, stress management.</td></tr></table>`),
  guideChapter("hair", "Chapter 2"),
  guideChapter("beard", "Chapter 3"),
  guideChapter("skin", "Chapter 4"),
  guideChapter("nutrition", "Chapter 5"),
  ch("ch-routine", "Master Daily Routine", "Chapter 6", `
<p class="lead">One schedule for hair, beard and skin, built for an office day. Required steps take about 10 minutes in the morning and 6 at night; exercise is the only long block.</p>
<div class="timeline">${GG.slots.map(s => `<div><b>${s.name}</b><span>${s.when}</span><span>${s.time}</span></div>`).join("")}</div>
${GG.slots.map(slotTable).join("")}
<h2 id="weekly">Weekly calendar</h2>
<table class="wk"><tr>${GG.week.map(w => `<th>${w.name}</th>`).join("")}</tr><tr>${GG.week.map(w => `<td>${w.items.map(i => `<div>${esc(i)}</div>`).join("")}</td>`).join("")}</tr></table>
<p class="muted small">Every day: cleanser AM + PM, moisturiser AM + PM, sunscreen AM, beard oil + brush, wide-tooth comb, water, protein, sleep.</p>
<h2>Introduction phases</h2><table><tr><th style="width:30%">Phase</th><th>What changes</th></tr>${GG.phases.map(p => `<tr><td><b>${esc(p.name)}</b></td><td>${esc(p.text)}</td></tr>`).join("")}</table>
<h2>Afternoon considerations</h2><ul><li>Reapply sunscreen before going outdoors and every 2 hours outside; a stick or spray over makeup-free skin is quickest.</li><li>Finish ~2 L of water by 5 pm; a protein-rich snack (chana, peanuts, curd) prevents evening cravings.</li><li>A 5-minute walk every hour helps posture, energy and stress.</li></ul>
<h2>Monthly progress checks</h2><ul><li>First Sunday: photos (hairline, top, crown, both cheeks, face) in the same light and position.</li><li>Six 1–10 scores in the app; review the weekly shedding counts.</li><li>Months 3, 6 and 12: compare against baseline; month 6 and 12 with your dermatologist.</li></ul>`),
  ch("ch-products", "Product Recommendations (India)", "Chapter 7", `
<p class="lead">A deliberately short list. Prices are approximate street prices in December 2026 and change often; check before buying. <b>Cosmetic</b> products improve how hair and skin look and feel. <b>Medical</b> products treat a cause and need a dermatologist.</p>
<h2>Skin</h2>${prodTable("skin")}<h2>Hair</h2>${prodTable("hair")}<h2>Beard</h2>${prodTable("beard")}
<h2>Starter budget</h2><table><tr><th>Kit</th><th>Includes</th><th>Approx. monthly cost</th></tr>
<tr><td><b>Essentials</b></td><td>Cleanser, moisturiser, sunscreen, shampoo, conditioner, coconut oil, jojoba oil</td><td>₹1,000–1,500 after the first purchase</td></tr>
<tr><td><b>Full routine</b></td><td>+ vitamin C, niacinamide, retinol, serum, mask</td><td>₹1,800–2,600</td></tr>
<tr><td><b>Medical (if prescribed)</b></td><td>+ minoxidil, ketoconazole</td><td>+ ₹700–1,400</td></tr></table>`),
  ch("ch-evidence", "Evidence at a Glance", "Chapter 8", `
<p class="lead">How strong the evidence is for the treatments and claims you'll come across.</p>
<p>${["strong", "moderate", "limited", "cosmetic", "none"].map(l => GG.ev(l)).join(" ")}</p>
<table><tr><th style="width:26%">Treatment</th><th style="width:16%">For</th><th style="width:16%">Evidence</th><th>Notes</th></tr>${GG.evidence.map(e => `<tr><td><b>${esc(e.t)}</b></td><td>${esc(e.for)}</td><td>${GG.ev(e.lvl)}</td><td>${cite(e.note)}</td></tr>`).join("")}</table>`),
  ch("ch-safety", "Results, Expectations & Safety", "Chapter 9", GG.guide.safety.sections.map(s => `<h2>${esc(s.title)}</h2><div class="prose">${cite(s.html)}</div>`).join("")),
  ch("ch-tracking", "Progress Tracking Sheets", "Chapter 10", `
<p class="lead">The app records all of this for you, with photos. These sheets are for printing or for a paper backup. Score 1–10 honestly, in the same light each month.</p>
${sheet("Monthly scores", ["Month", "Date", "Hair density", "Shedding control", "Cheek coverage", "Beard thickness", "Skin glow", "Skin texture", "Notes"], 12)}
<div class="pb"></div>
${sheet("Weekly shedding log (60-second comb count)", ["Week", "Date", "Count", "Wash day?", "Stress / illness / diet notes"], 16, "A rising trend for 4+ weeks, or clumps, is a reason to see your dermatologist.")}
${sheet("Beard 3 · 6 · 12-month review", ["Checkpoint", "Date", "Left cheek", "Right cheek", "Thickness", "Style / length", "Decision"], 4)}
<h3>Daily checklist (photocopy for a week)</h3><table class="track"><tr><th style="width:40%">Step</th>${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(d => `<th>${d}</th>`).join("")}</tr>${GG.tasks.filter(t => !t.flag && !t.optional && !t.days && t.id !== "m-vitc").map(t => `<tr><td>${esc(t.title.replace(/\s*\(.+\)$/, ""))}</td>${"<td></td>".repeat(7)}</tr>`).join("")}</table>`),
  ch("ch-refs", "References & Sources", "Chapter 11", `<p class="lead">Numbers in the text link here; each source links to the original.</p><ol class="refs">${GG.refs.map((r, i) => `<li id="ref-${i + 1}"><a href="${r.u}">${esc(r.t)}</a><br><span class="url">${esc(r.u)}</span></li>`).join("")}</ol>
<div class="note"><b>Disclaimer.</b> ${esc(GG.meta.disclaimer)}</div>`),
].join("");

const noise = `url("data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1  0 0 0 0 .95  0 0 0 0 .85  0 0 0 .35 0'/></filter><rect width='300' height='300' filter='url(#n)'/></svg>`)}")`;
const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${GG.meta.title}</title><style>
@page { size: 148mm 210mm; margin: 14mm 12mm 15mm; }
@page :first { margin: 0; }
:root { --g: #2f5d45; --g2: #4f8a68; --b: #3f6f8f; --s: #b8915f; --ink: #1f2420; --mut: #5f6862; --line: #e3ddd1; --cream: #f7f3ea; --red: #b5473b; }
* { box-sizing: border-box; }
body { margin: 0; font: 8.6pt/1.5 "Inter", "DejaVu Sans", sans-serif; color: var(--ink); -webkit-print-color-adjust: exact; print-color-adjust: exact; }
h1, h2, h3 { font-family: Georgia, "DejaVu Serif", serif; font-weight: 600; color: var(--g); break-after: avoid; }
h1 { font-size: 21pt; margin: 0; line-height: 1.1; } h2 { font-size: 12.5pt; margin: 16px 0 6px; } h3 { font-size: 10pt; margin: 12px 0 5px; }
p { margin: 0 0 7px; } ul, ol { margin: 0 0 8px; padding-left: 16px; } li { margin: 2px 0; }
a { color: var(--b); text-decoration: none; } sup a { font-weight: 700; font-size: 6.5pt; padding: 0 1px; }
.muted { color: var(--mut); } .small { font-size: 7.4pt; }
table { width: 100%; border-collapse: collapse; margin: 6px 0 10px; font-size: 7.6pt; break-inside: auto; }
tr { break-inside: avoid; }
.prose table { break-inside: avoid; }
th { background: var(--cream); color: var(--g); text-align: left; font-weight: 700; font-size: 6.8pt; text-transform: uppercase; letter-spacing: .04em; padding: 5px 6px; border-bottom: 1.2px solid var(--g2); }
td { padding: 5px 6px; border-bottom: .6px solid var(--line); vertical-align: top; }
.warn { background: #fbecea; border-left: 2.5px solid var(--red); padding: 7px 10px; border-radius: 4px; margin: 6px 0 10px; break-inside: avoid; }
.warn ul { margin: 4px 0 0; }
.ev { display: inline-block; padding: 1px 6px; border-radius: 8px; font-size: 6.6pt; font-weight: 700; white-space: nowrap; }
.ev-strong { background: #e1eee6; color: #2f6a4a; } .ev-moderate { background: #e0eaf3; color: #335f84; } .ev-limited { background: #f8ecd6; color: #8a6020; } .ev-none { background: #f6e1de; color: #a3402f; } .ev-cosmetic { background: #f2e8da; color: #8a6a3e; }
.cover { width: 148mm; height: 210mm; background: var(--g); background-image: ${noise}, radial-gradient(120% 90% at 20% 10%, #3d7558 0%, #2f5d45 45%, #244a37 100%); color: #f7f1e4; position: relative; padding: 22mm 16mm; break-after: page; overflow: hidden; }
.cover .eyebrow { font-size: 7.5pt; letter-spacing: .25em; text-transform: uppercase; opacity: .8; }
.cover h1 { color: #f7f1e4; font-size: 27pt; line-height: 1.08; margin: 12mm 0 6mm; letter-spacing: -.01em; }
.cover .sub { font-family: Georgia, serif; font-size: 11.5pt; font-style: italic; opacity: .9; max-width: 105mm; line-height: 1.4; }
.cover .mark { position: absolute; right: -18mm; bottom: 30mm; width: 95mm; opacity: .16; }
.cover .foot { position: absolute; left: 16mm; right: 16mm; bottom: 16mm; font-size: 7.5pt; opacity: .85; display: flex; justify-content: space-between; border-top: .6px solid rgba(247,241,228,.4); padding-top: 4mm; }
.toc { break-after: page; }
.toc a { display: flex; gap: 10px; align-items: baseline; padding: 6px 0; border-bottom: .6px solid var(--line); color: var(--ink); font-size: 10pt; }
.toc a span { color: var(--s); font-size: 7.5pt; font-weight: 700; text-transform: uppercase; letter-spacing: .08em; width: 62px; flex: none; }
.toc a.sub { font-size: 8pt; padding: 3px 0 3px 72px; border: 0; color: var(--mut); }
.chapter { break-before: page; }
.ch-head { border-bottom: 2px solid var(--g2); padding-bottom: 8px; margin-bottom: 12px; }
.kicker { color: var(--s); font-size: 7.5pt; font-weight: 700; text-transform: uppercase; letter-spacing: .14em; margin-bottom: 3px; }
.lead { font-size: 9.6pt; color: var(--mut); font-family: Georgia, serif; font-style: italic; line-height: 1.5; }
.cards3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 6px; margin: 8px 0; }
.pc { border-radius: 6px; padding: 7px 9px; background: var(--cream); border-top: 3px solid var(--g2); }
.pc.b { border-color: var(--b); } .pc.s { border-color: var(--s); } .pc h3 { margin: 0 0 4px; } .pc ul { padding-left: 12px; font-size: 7.4pt; }
.timeline { display: grid; grid-template-columns: repeat(4, 1fr); gap: 5px; margin: 6px 0 4px; }
.timeline div { background: var(--cream); border-radius: 6px; padding: 6px 8px; display: flex; flex-direction: column; }
.timeline b { color: var(--g); } .timeline span { font-size: 7pt; color: var(--mut); }
.dot { display: inline-block; width: 6px; height: 6px; border-radius: 50%; margin-right: 4px; } .d-hair { background: var(--g2); } .d-beard { background: var(--b); } .d-skin { background: var(--s); } .d-life { background: #8b7bb8; }
.rt td:first-child, .pt td:first-child { font-size: 7.8pt; }
.pt td { font-size: 7.1pt; } .cat { display: block; font-size: 6.4pt; color: var(--s); font-weight: 700; text-transform: uppercase; letter-spacing: .05em; }
.tag { display: inline-block; margin-top: 3px; font-size: 6.2pt; font-weight: 700; padding: 1px 5px; border-radius: 6px; } .tag.cosmetic { background: #f2e8da; color: #8a6a3e; } .tag.treatment { background: #f6e1de; color: #a3402f; }
.prod { border: .6px solid var(--line); border-left: 3px solid var(--g2); border-radius: 6px; padding: 7px 10px; margin: 0 0 8px; break-inside: avoid; }
.prod .ph { display: flex; justify-content: space-between; gap: 10px; margin-bottom: 4px; } .prod .ph b { font-size: 9pt; } .prod .pr { text-align: right; font-weight: 700; color: var(--g); font-size: 7.6pt; flex: none; max-width: 40%; }
.prod dl { display: grid; grid-template-columns: 62px 1fr; gap: 2px 8px; margin: 0; font-size: 7.4pt; } .prod dt { color: var(--mut); font-weight: 600; } .prod dd { margin: 0; }
.wk td { font-size: 7pt; width: 14.28%; } .wk td div { padding: 2px 0; border-bottom: .5px dotted var(--line); }
.track td { height: 17px; } .pb { break-after: page; }
.refs li { margin: 0 0 5px; font-size: 7.6pt; } .refs .url { color: var(--mut); font-size: 6.4pt; word-break: break-all; }
.note { margin-top: 12px; background: var(--cream); padding: 8px 10px; border-radius: 6px; font-size: 7.4pt; }
</style></head><body>
<div class="cover"><div class="eyebrow">Glow &amp; Grow · Personal Edition · ${GG.meta.updated}</div><h1>The Personal<br>Hair, Beard &amp;<br>Skin Care Playbook</h1><div class="sub">${GG.meta.subtitle}</div>
${fs.readFileSync(`${APP}/icons/icon.svg`, "utf8").replace("<svg ", '<svg class="mark" ').replace(/<rect[^>]*\/>/, "")}
<div class="foot"><span>Evidence-based · India edition</span><span>Companion app: Glow &amp; Grow</span></div></div>
<div class="toc"><div class="kicker">Contents</div><h1 style="margin-bottom:10px">Inside this playbook</h1>
${chapters.map(c => `<a href="#${c.id}"><span>${c.kicker}</span>${c.title}</a>${(GG.guide[c.id.replace("ch-", "")]?.sections || []).filter((_, i) => i < 12).map(s => `<a class="sub" href="#${s.id}">${esc(s.title)}</a>`).join("")}`).join("")}
<div class="note" style="margin-top:14px"><b>Important.</b> ${esc(GG.meta.disclaimer)}</div></div>
${body}</body></html>`;

fs.writeFileSync("/tmp/playbook.html", html);
const browser = await chromium.launch({ executablePath: process.argv[2] || process.env.CHROME || undefined });
const page = await browser.newPage();
await page.setContent(html, { waitUntil: "networkidle" });
await page.pdf({ path: `${APP}/playbook.pdf`, preferCSSPageSize: true, printBackground: true, displayHeaderFooter: true, headerTemplate: "<span></span>",
  footerTemplate: `<div style="font-size:6.5pt;color:#8a8f88;width:100%;padding:0 12mm;display:flex;justify-content:space-between;font-family:sans-serif"><span>The Personal Hair, Beard &amp; Skin Care Playbook</span><span class="pageNumber"></span></div>` });
await browser.close();
console.log("playbook.pdf written");
