// Content model and pure helpers. Works in the browser (window.CO) and in Node tests (module.exports).
(function (root) {
  "use strict";
  const SECTIONS = [
    { id: "hr", name: "HR round", icon: "people", blurb: "Questions, why they are asked, and sample answers" },
    { id: "manager", name: "Managerial round", icon: "briefcase", blurb: "Projects, judgement and real situations" },
    { id: "communicate", name: "Communication", icon: "chat", blurb: "Colleagues, manager, seniors, meetings, email" },
    { id: "visibility", name: "Visibility & growth", icon: "star", blurb: "Get noticed, outshine, get promoted" },
    { id: "politics", name: "Office politics", icon: "chess", blurb: "Credit, blame, favouritism, gossip and more" },
    { id: "salary", name: "Salary & negotiation", icon: "rupee", blurb: "Offers, raises, counters and trade-offs" },
    { id: "email", name: "Emails & messages", icon: "mail", blurb: "Ready templates you can adapt" }
  ];

  const slug = s => s.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
  const topics = [];
  const byId = new Map();
  const byTitle = new Map();

  function parseLines(t, lines) {
    for (const raw of lines) {
      const line = raw.trim();
      if (!line) continue;
      let m;
      if ((m = line.match(/^(say|bad)\[(.+?)\]: (.+)$/))) t.blocks.push({ type: m[1], label: m[2], text: m[3] });
      else if ((m = line.match(/^q\[(.+?)\]: (.+)$/))) t.blocks.push({ type: "follow", label: m[1], text: m[2] });
      else if ((m = line.match(/^(why|p|h|avoid|tip): (.+)$/))) t.blocks.push({ type: m[1], text: m[2] });
      else if (line.startsWith("- ")) t.blocks.push({ type: "li", text: line.slice(2) });
      else throw new Error(`Unrecognised line in "${t.title}": ${line}`);
    }
  }

  function add(section, text) {
    if (!SECTIONS.some(s => s.id === section)) throw new Error("Unknown section " + section);
    let group = "", t = null, buf = [];
    const flush = () => { if (t) parseLines(t, buf); buf = []; };
    for (const line of text.split("\n")) {
      if (line.startsWith("## ")) {
        flush();
        const title = line.slice(3).trim();
        const id = `${section}-${slug(title)}`;
        if (byId.has(id)) throw new Error("Duplicate topic " + id);
        t = { id, section, group, title, blocks: [] };
        topics.push(t); byId.set(id, t); byTitle.set(title, t);
      } else if (line.startsWith("# ")) { flush(); t = null; group = line.slice(2).trim(); }
      else buf.push(line);
    }
    flush();
  }

  // Extra sample answers for a topic defined elsewhere; kept after its examples, before follow-ups and tips.
  function more(title, text) {
    const t = byTitle.get(title);
    if (!t) throw new Error("more(): no topic titled " + title);
    const extra = { title, blocks: [] };
    parseLines(extra, text.split("\n"));
    let at = -1;
    t.blocks.forEach((b, i) => { if (b.type === "say") at = i; });
    t.blocks.splice(at < 0 ? t.blocks.length : at + 1, 0, ...extra.blocks);
  }

  // Break text into sentence-sized chunks: long utterances are cut off by some speech engines.
  function chunks(text, max = 220) {
    const out = [];
    let cur = "";
    for (const s of text.match(/[^.!?;]+[.!?;]*\s*/g) || [text]) {
      let piece = s;
      while (piece.length > max) {
        const cut = piece.lastIndexOf(" ", max);
        const n = cut > 0 ? cut : max;
        if (cur.trim()) { out.push(cur.trim()); cur = ""; }
        out.push(piece.slice(0, n).trim()); piece = piece.slice(n);
      }
      if ((cur + piece).length > max && cur.trim()) { out.push(cur.trim()); cur = ""; }
      cur += piece;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }

  const isQuestion = t => t.section === "hr" || t.section === "manager";
  const end = s => (/[.!?:]$/.test(s) ? s : s + ".");

  // What gets read aloud for one topic. block: -1 is the title, otherwise the index in t.blocks.
  function segments(t) {
    const out = [];
    const push = (block, text, voice) => chunks(text).forEach(c => out.push({ block, text: c, voice }));
    push(-1, end(t.title), "q");
    let n = 0;
    t.blocks.forEach((b, i) => {
      if (b.type === "say") push(i, `${isQuestion(t) ? "Sample answer" : "Example"} ${++n}, ${b.label}. ${b.text}`, "a");
      else if (b.type === "bad") push(i, `What not to say. ${b.text}`, "n");
      else if (b.type === "follow") { push(i, `Follow up question. ${b.label}`, "q"); push(i, b.text, "a"); }
      else if (b.type === "why") push(i, `Why they ask. ${b.text}`, "n");
      else if (b.type === "avoid") push(i, `Avoid this. ${b.text}`, "n");
      else if (b.type === "tip") push(i, `Tip. ${b.text}`, "n");
      else push(i, end(b.text), "n");
    });
    return out;
  }

  function search(query, limit = 60) {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const scored = [];
    for (const t of topics) {
      const title = t.title.toLowerCase();
      const all = title + " " + t.group.toLowerCase() + " " + t.blocks.map(b => `${b.label || ""} ${b.text}`).join(" ").toLowerCase();
      if (!words.every(w => all.includes(w))) continue;
      scored.push([words.filter(w => title.includes(w)).length, t]);
    }
    return scored.sort((a, b) => b[0] - a[0]).slice(0, limit).map(x => x[1]);
  }

  // Yearly fixed pay comparison (before tax).
  function hike(current, offer) {
    if (!(current > 0) || !(offer > 0)) return null;
    return { percent: Math.round(((offer - current) / current) * 1000) / 10, monthly: Math.round((offer - current) / 12) };
  }

  // ---------- voices ----------
  // Three female and three male choices. pitch keeps them distinct even when the device has few voices.
  const VOICES = [
    { id: "f1", gender: "f", name: "Female 1", style: "Warm", pitch: 1 },
    { id: "f2", gender: "f", name: "Female 2", style: "Bright", pitch: 1.14 },
    { id: "f3", gender: "f", name: "Female 3", style: "Soft and low", pitch: 0.9 },
    { id: "m1", gender: "m", name: "Male 1", style: "Clear", pitch: 1 },
    { id: "m2", gender: "m", name: "Male 2", style: "Deep", pitch: 0.82 },
    { id: "m3", gender: "m", name: "Male 3", style: "Youthful", pitch: 1.12 }
  ];
  const TONES = [
    { id: "natural", name: "Natural", rate: 1, pitch: 1 },
    { id: "calm", name: "Calm", rate: 0.88, pitch: 0.96 },
    { id: "confident", name: "Confident", rate: 0.98, pitch: 0.92 },
    { id: "lively", name: "Lively", rate: 1.12, pitch: 1.08 }
  ];
  // Pitch used when the device has no voice of that gender, so the default voice has to imitate it.
  const IMITATE = { f1: 1.25, f2: 1.4, f3: 1.12, m1: 0.75, m2: 0.6, m3: 0.85 };

  // Android voice codes do not say the gender; this is a best guess by code.
  const CODES = {
    "en-in-x-ena": "f", "en-in-x-enc": "f", "en-in-x-end": "m", "en-in-x-ene": "m",
    "en-us-x-sfg": "f", "en-us-x-iob": "f", "en-us-x-iog": "f", "en-us-x-tpc": "f", "en-us-x-tpf": "f",
    "en-us-x-iol": "m", "en-us-x-iom": "m", "en-us-x-tpd": "m",
    "en-gb-x-gba": "f", "en-gb-x-gbc": "f", "en-gb-x-gbg": "f", "en-gb-x-gbb": "m", "en-gb-x-gbd": "m", "en-gb-x-rjs": "m",
    "en-au-x-aua": "f", "en-au-x-auc": "f", "en-au-x-aub": "m", "en-au-x-aud": "m",
    "hi-in-x-hia": "f", "hi-in-x-hic": "f", "hi-in-x-hid": "m", "hi-in-x-hie": "m"
  };
  const FEMALE = /female|woman|zira|heera|neerja|swara|kalpana|lekha|veena|samantha|karen|moira|tessa|victoria|susan|hazel|catherine|fiona|serena|aria|jenny|sonia|libby|natasha|clara|emma|ananya|aditi|raveena|kajal/i;
  const MALE = /\bmale\b|\bman\b|ravi|prabhat|hemant|madhur|david|\bmark\b|daniel|rishi|\balex\b|\bfred\b|george|james|\bguy\b|ryan|thomas|oliver|aaron|arthur|gordon|kunal|aarav/i;
  const base = id => String(id).toLowerCase().replace(/-(local|network)$/, "");
  const gender = v => CODES[base(v.id)] || (FEMALE.test(v.name) ? "f" : MALE.test(v.name) ? "m" : "");
  const LANGS = ["en-IN", "en-GB", "en-US", "en-AU"];
  const rank = v => { const i = LANGS.indexOf(v.lang); return i >= 0 ? i : v.lang.startsWith("en") ? 4 : v.lang === "hi-IN" ? 5 : 9; };

  // device: [{id, name, lang, offline?}]. Returns VOICES, each with the device voice it uses and its pitch.
  function assignVoices(device) {
    const seen = new Map(); // Android lists most voices twice (-local and -network): keep the offline one
    for (const v of device) {
      if (rank(v) > 5) continue;
      const prev = seen.get(base(v.id));
      if (!prev || (v.offline && !prev.offline)) seen.set(base(v.id), v);
    }
    const all = [...seen.values()].sort((a, b) => rank(a) - rank(b) || (b.offline ? 1 : 0) - (a.offline ? 1 : 0) || a.id.localeCompare(b.id));
    const by = g => all.filter(v => gender(v) === g);
    const pools = { f: by("f"), m: by("m") };
    const fallback = all.find(v => !gender(v)) || all[0] || null;
    return VOICES.map(slot => {
      const pool = pools[slot.gender];
      const n = Number(slot.id[1]) - 1;
      if (pool.length) return { ...slot, voice: pool[n % pool.length], real: true };
      return { ...slot, pitch: IMITATE[slot.id], voice: fallback, real: false };
    });
  }

  // How one sentence should be spoken: questions rise a little, notes slow down a little.
  function delivery(seg, slot, tone, speed) {
    const lift = seg.voice === "q" || seg.text.endsWith("?") ? 1.08 : seg.voice === "n" ? 0.96 : 1;
    const pace = seg.voice === "q" ? 0.95 : seg.voice === "n" ? 0.97 : 1;
    const clamp = (x, lo, hi) => Math.round(Math.min(hi, Math.max(lo, x)) * 100) / 100;
    return { pitch: clamp(slot.pitch * tone.pitch * lift, 0.5, 2), rate: clamp(speed * tone.rate * pace, 0.5, 2) };
  }

  const CO = { VOICES, TONES, assignVoices, delivery, SECTIONS, topics, byId, add, more, chunks, segments, search, hike, isQuestion, slug };
  root.CO = CO;
  if (typeof module !== "undefined") module.exports = CO;
})(typeof window !== "undefined" ? window : globalThis);
