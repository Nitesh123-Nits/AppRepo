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

  const CO = { SECTIONS, topics, byId, add, more, chunks, segments, search, hike, isQuestion, slug };
  root.CO = CO;
  if (typeof module !== "undefined") module.exports = CO;
})(typeof window !== "undefined" ? window : globalThis);
