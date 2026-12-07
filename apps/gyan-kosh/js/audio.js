// Audiobook mode: reads a chapter aloud with the device's text-to-speech voices.
// Android app → native TTS plugin (@capacitor-community/text-to-speech); web → speechSynthesis.
// The whole chapter is queued up front, so playback keeps going when the screen is off or the app is
// in the background; the current paragraph is highlighted and followed while the screen is on.
import { store } from "./store.js";
import { esc, icon, $, $$, toast, sheet, closeSheet } from "./ui.js";

const SAMPLE = "Namaste. This is how I will sound reading the scriptures to you in Gyan Kosh.";
const RATES = [0.75, 0.9, 1, 1.15, 1.3, 1.5, 1.75, 2];

// ---------- engines ----------
const nativeTTS = () => (window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins?.TextToSpeech : null);

// Gender of Google TTS voices on Android, by voice code. A best guess: the API does not report gender.
const GENDER = {
  "en-in-x-ena": "f", "en-in-x-enc": "f", "en-in-x-end": "m", "en-in-x-ene": "m",
  "en-us-x-sfg": "f", "en-us-x-iob": "f", "en-us-x-iog": "f", "en-us-x-tpc": "f", "en-us-x-tpf": "f",
  "en-us-x-iol": "m", "en-us-x-iom": "m", "en-us-x-tpd": "m",
  "en-gb-x-gba": "f", "en-gb-x-gbc": "f", "en-gb-x-gbg": "f", "en-gb-x-gbb": "m", "en-gb-x-gbd": "m", "en-gb-x-rjs": "m",
  "en-au-x-aua": "f", "en-au-x-auc": "f", "en-au-x-aub": "m", "en-au-x-aud": "m",
  "hi-in-x-hia": "f", "hi-in-x-hic": "f", "hi-in-x-hid": "m", "hi-in-x-hie": "m"
};
const F_NAMES = /female|woman|girl|zira|heera|neerja|swara|kalpana|lekha|veena|samantha|karen|moira|tessa|victoria|susan|hazel|catherine|fiona|kate|serena|aria|jenny|sonia|libby|natasha|clara|emma|ava|allison|ananya|aditi|raveena|kajal/i;
const M_NAMES = /\bmale\b|\bman\b|ravi|prabhat|hemant|madhur|david|mark\b|daniel|rishi|alex\b|fred\b|george|james|guy\b|ryan|thomas|oliver|aaron|arthur|gordon|\btom\b|rocko|eddy|reed|kunal|aarav/i;
function guessGender(id, name) {
  const code = id.toLowerCase().replace(/-(local|network)$/, "");
  if (GENDER[code]) return GENDER[code];
  if (F_NAMES.test(name)) return "f";
  if (M_NAMES.test(name)) return "m";
  return "";
}
const REGION = { "en-IN": "English (India)", "en-GB": "English (UK)", "en-US": "English (US)", "en-AU": "English (Australia)", "hi-IN": "Hindi (India) · Indian accent" };
const regionOf = lang => REGION[lang] || (lang?.startsWith("en") ? "English (" + lang.split("-")[1] + ")" : lang || "Other");
const groupRank = lang => (lang === "en-IN" ? 0 : lang?.startsWith("en") ? 1 : lang === "hi-IN" ? 2 : 3);

let voiceCache = null;
async function loadVoices() {
  if (voiceCache) return voiceCache;
  let raw = [];
  const n = nativeTTS();
  if (n) {
    try { raw = (await n.getSupportedVoices()).voices.map((v, idx) => ({ id: v.voiceURI, lang: (v.lang || "").replace("_", "-"), name: v.voiceURI, offline: v.localService, idx })); }
    catch { raw = []; }
    // Android lists most voices twice (-local and -network): keep one, preferring the offline copy.
    const seen = new Map();
    for (const v of raw) {
      const base = v.id.replace(/-(local|network)$/, "");
      const prev = seen.get(base);
      if (!prev || (!prev.offline && v.offline)) seen.set(base, v);
    }
    raw = [...seen.values()];
  } else if ("speechSynthesis" in window) {
    const get = () => speechSynthesis.getVoices();
    let list = get();
    if (!list.length) list = await new Promise(r => { const t = setTimeout(() => r(get()), 1500); speechSynthesis.addEventListener("voiceschanged", () => { clearTimeout(t); r(get()); }, { once: true }); });
    raw = list.map(v => ({ id: v.voiceURI || v.name, lang: v.lang.replace("_", "-"), name: v.name, offline: v.localService, web: v }));
  }
  // English voices first (India first), then Hindi (reads English with an Indian accent); other languages are hidden.
  raw = raw.filter(v => v.lang?.startsWith("en") || v.lang === "hi-IN");
  raw.sort((a, b) => groupRank(a.lang) - groupRank(b.lang) || a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name));
  const count = {};
  voiceCache = raw.map(v => {
    const g = guessGender(v.id, v.name);
    const key = v.lang + g; count[key] = (count[key] || 0) + 1;
    const nice = v.web ? v.name.replace(/^(Microsoft|Google|Apple)\s+/, "").replace(/\s*[-–(].*$/, "").replace(/ Online$/, "") : "";
    const label = (g === "f" ? "Female" : g === "m" ? "Male" : "Voice") + " " + count[key] + (nice ? ` · ${nice}` : "");
    return { ...v, gender: g, label, region: regionOf(v.lang) };
  });
  return voiceCache;
}

async function currentVoice() {
  const vs = await loadVoices();
  const want = store.s.settings.voice;
  return vs.find(v => v.id === want) || vs.find(v => v.lang === "en-IN") || vs[0] || null;
}

// Split long paragraphs for the web engine (Chrome cuts off utterances after ~15 s).
function pieces(text, max) {
  if (text.length <= max) return [text];
  const out = []; let cur = "";
  for (const s of text.match(/[^.!?;]+[.!?;]*\s*/g) || [text]) {
    if ((cur + s).length > max && cur) { out.push(cur.trim()); cur = ""; }
    cur += s;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

// speakAll(texts, onEach): queues every text and calls onEach(i) when text i finishes. Returns nothing;
// stopEngine() cancels everything. A generation counter discards callbacks from cancelled queues.
let gen = 0;
async function speakAll(texts, onEach, onError, voiceId) {
  const my = ++gen;
  const v = voiceId ? (await loadVoices()).find(x => x.id === voiceId) || await currentVoice() : await currentVoice();
  if (my !== gen) return;
  const s = store.s.settings;
  const n = nativeTTS();
  if (n) {
    texts.forEach((text, i) => {
      n.speak({ text, lang: v?.lang || "en-IN", voice: v ? v.idx : undefined, rate: s.audioRate, pitch: s.audioPitch, queueStrategy: i ? 1 : 0 })
        .then(() => { if (my === gen) onEach(i); })
        .catch(e => { if (my === gen) onError(e); });
    });
    return;
  }
  if (!("speechSynthesis" in window)) { onError(new Error("This browser cannot read aloud.")); return; }
  speechSynthesis.cancel();
  keep = [];
  texts.forEach((text, i) => {
    const parts = pieces(text, 220);
    parts.forEach((p, j) => {
      const u = new SpeechSynthesisUtterance(p);
      if (v?.web) u.voice = v.web;
      u.lang = v?.lang || "en-IN"; u.rate = s.audioRate; u.pitch = s.audioPitch;
      if (j === parts.length - 1) u.onend = () => { if (my === gen) onEach(i); };
      u.onerror = e => { if (my === gen && e.error !== "interrupted" && e.error !== "canceled") onError(new Error(e.error)); };
      keep.push(u); speechSynthesis.speak(u);
    });
  });
}
let keep = []; // hold utterances so Chrome does not garbage-collect them before onend fires
function stopEngine() {
  gen++;
  const n = nativeTTS();
  if (n) n.stop().catch(() => {});
  else if ("speechSynthesis" in window) speechSynthesis.cancel();
  keep = [];
}

export const audioSupported = () => !!nativeTTS() || "speechSynthesis" in window;

// ---------- player state ----------
const P = { ctx: null, segs: [], idx: 0, playing: false, sleepAt: 0, sleepEnd: false, sleepT: 0, carry: null, lock: null, followPause: 0 };

function buildSegments(root) {
  const segs = [];
  for (const el of $$(".chhead .num, .chhead h2, .reader > h3, .reader [data-pid]", root)) {
    if (el.closest("#ch-notes")) continue;
    let text = el.textContent.replace(/\s+/g, " ").trim();
    if (!text) continue;
    if (el.matches(".num")) text = text.replace(/·.*$/, "").trim();
    if (!/[.!?:;]$/.test(text)) text += ".";
    segs.push({ el, text });
  }
  return segs;
}

// Called by the reader after a chapter renders.
export function attachAudio(ctx) {
  P.ctx = ctx;
  P.segs = buildSegments(ctx.root);
  const carry = P.carry; P.carry = null;
  const auto = ctx.query.get("listen") === "1" || (carry && carry.book === ctx.book.id && Date.now() - carry.at < 4000);
  if (ctx.query.get("listen") === "1") history.replaceState(null, "", location.hash.replace(/[?&]listen=1/, ""));
  if (auto) start(0);
  else if (P.playing) stop();
}

// Called by the reader's cleanup when leaving the chapter.
export function detachAudio() {
  if (P.playing) P.carry = { book: P.ctx?.book.id, at: Date.now() }; // keep listening if the next page is a chapter of the same book
  stopEngine(); P.playing = false;
  $$(".speaking").forEach(e => e.classList.remove("speaking"));
  $(".player")?.remove(); document.body.classList.remove("listening");
  releaseLock(); P.ctx = null;
}

// Start from the paragraph at the top of the screen.
export function listenHere() {
  if (P.playing) { pause(); return; }
  const i = P.segs.findIndex(s => s.el.getBoundingClientRect().bottom > 90);
  start(Math.max(0, i));
}

function start(i) {
  if (!P.segs.length) return;
  P.idx = Math.max(0, Math.min(i, P.segs.length - 1));
  P.playing = true;
  renderPlayer();
  mark();
  acquireLock();
  P.base = P.idx;
  speakAll(P.segs.slice(P.idx).map(s => s.text), onSegmentDone, e => {
    toast(nativeTTS() ? "Voice not available. Pick another voice or install voice data." : "Could not read aloud: " + e.message);
    pause();
  });
}

function onSegmentDone(j) {
  const done = P.base + j;
  P.idx = done + 1;
  if (P.sleepAt && Date.now() >= P.sleepAt) { pause(); toast("Sleep timer: paused"); P.sleepAt = 0; renderPlayer(); return; }
  if (P.idx >= P.segs.length) return chapterEnd();
  mark(); renderPlayer();
}

function chapterEnd() {
  const { book, ch, next } = P.ctx;
  store.setProgress(book.id, ch.id, 1);
  if (P.sleepEnd || !next) {
    P.sleepEnd = false; pause(); P.idx = 0;
    toast(next ? "Sleep timer: stopped at the end of the chapter" : "You have finished this book");
    return;
  }
  P.carry = { book: book.id, at: Date.now() };
  P.playing = false; // detach keeps the carry
  location.hash = `#/read/${book.id}/${next.id}?listen=1`;
}

function pause() {
  stopEngine(); P.playing = false; renderPlayer(); releaseLock();
}
function stop() {
  stopEngine(); P.playing = false; $(".player")?.remove(); document.body.classList.remove("listening");
  $$(".speaking").forEach(e => e.classList.remove("speaking")); releaseLock();
  clearTimeout(P.sleepT); P.sleepAt = 0; P.sleepEnd = false;
}

function mark() {
  $$(".speaking").forEach(e => e.classList.remove("speaking"));
  const s = P.segs[P.idx]; if (!s) return;
  s.el.classList.add("speaking");
  if (document.visibilityState === "visible" && Date.now() > P.followPause) s.el.scrollIntoView({ block: "center", behavior: "smooth" });
}
// Stop auto-scrolling for a while when the reader scrolls by hand.
["touchmove", "wheel"].forEach(ev => addEventListener(ev, () => { if (P.playing) P.followPause = Date.now() + 8000; }, { passive: true }));

async function acquireLock() { try { P.lock = await navigator.wakeLock?.request("screen"); } catch { P.lock = null; } }
function releaseLock() { try { P.lock?.release(); } catch { /* already released */ } P.lock = null; }
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && P.playing && !P.lock) acquireLock(); });

// ---------- player UI ----------
function minutesLeft() {
  const chars = P.segs.slice(P.idx).reduce((a, s) => a + s.text.length, 0);
  return Math.max(1, Math.round(chars / (14.5 * store.s.settings.audioRate) / 60));
}

async function renderPlayer() {
  let el = $(".player");
  if (!el) { el = document.createElement("div"); el.className = "player"; el.setAttribute("role", "region"); el.setAttribute("aria-label", "Audiobook player"); document.body.append(el); document.body.classList.add("listening"); }
  const v = await currentVoice();
  const s = store.s.settings;
  const timer = P.sleepEnd ? "End of chapter" : P.sleepAt ? `${Math.max(1, Math.round((P.sleepAt - Date.now()) / 60000))} min` : "";
  el.innerHTML = `<div class="pl-info"><button class="pl-voice" data-a="voice">${icon("headphones")}<span>${esc(v ? v.label : "Default voice")}</span>${icon("chev", "chev")}</button>
    <span class="pl-meta">${Math.min(P.idx + 1, P.segs.length)} / ${P.segs.length} · ~${minutesLeft()} min${timer ? ` · ${icon("moon")} ${esc(timer)}` : ""}</span></div>
  <div class="pl-ctrl">
    <button class="ib" data-a="rate" aria-label="Speed">${s.audioRate}×</button>
    <button class="ib" data-a="prev" aria-label="Previous paragraph">${icon("prev")}</button>
    <button class="pl-main" data-a="toggle" aria-label="${P.playing ? "Pause" : "Play"}">${icon(P.playing ? "pause" : "play")}</button>
    <button class="ib" data-a="next" aria-label="Next paragraph">${icon("next")}</button>
    <button class="ib ${timer ? "on" : ""}" data-a="sleep" aria-label="Sleep timer">${icon("moon")}</button>
    <button class="ib" data-a="close" aria-label="Close player">${icon("x")}</button>
  </div>`;
  el.onclick = e => {
    const a = e.target.closest("[data-a]")?.dataset.a; if (!a) return;
    if (a === "toggle") P.playing ? pause() : start(P.idx >= P.segs.length ? 0 : P.idx);
    if (a === "prev") start(P.idx - 1);
    if (a === "next") { if (P.idx + 1 < P.segs.length) start(P.idx + 1); else chapterEnd(); }
    if (a === "close") stop();
    if (a === "voice") voiceSheet();
    if (a === "sleep") sleepSheet();
    if (a === "rate") {
      const r = RATES[(RATES.indexOf(s.audioRate) + 1) % RATES.length] || 1;
      store.setSetting("audioRate", r);
      if (P.playing) start(P.idx); else renderPlayer();
    }
  };
}

function sleepSheet() {
  const opts = [[0, "Off"], [15, "15 minutes"], [30, "30 minutes"], [45, "45 minutes"], [60, "1 hour"], [-1, "End of this chapter"]];
  sheet(`<h3>Sleep timer</h3><p class="small muted" style="margin-top:0">Reading pauses at the end of the paragraph after the time is up.</p>
  <div class="list">${opts.map(([m, l]) => `<a href="javascript:void 0" data-m="${m}"><span class="grow"><span class="t">${l}</span></span></a>`).join("")}</div>`, sh => {
    $$("[data-m]", sh).forEach(a => a.onclick = () => {
      const m = +a.dataset.m;
      P.sleepEnd = m === -1; P.sleepAt = m > 0 ? Date.now() + m * 60000 : 0;
      closeSheet(); renderPlayer(); toast(m ? `Sleep timer: ${a.textContent.trim()}` : "Sleep timer off");
    });
  });
}

// Voice picker: every voice on the device, grouped by accent, each with a preview.
export async function voiceSheet() {
  const vs = await loadVoices();
  const cur = await currentVoice();
  const s = store.s.settings;
  const groups = {};
  vs.forEach(v => (groups[v.region] ||= []).push(v));
  const row = v => `<div class="vrow ${cur?.id === v.id ? "on" : ""}" data-id="${esc(v.id)}">
    <button class="vpick" data-pick="${esc(v.id)}"><span class="radio"></span><span class="grow"><span class="t">${esc(v.label)}</span>
    <span class="s">${v.gender === "f" ? "Female voice" : v.gender === "m" ? "Male voice" : "Voice"} · ${v.offline ? "works offline" : "needs internet"}</span></span></button>
    <button class="ib" data-try="${esc(v.id)}" aria-label="Preview ${esc(v.label)}">${icon("play")}</button></div>`;
  const n = nativeTTS();
  sheet(`<h3>Choose a voice</h3>
  ${vs.length ? `<p class="small muted" style="margin-top:0">Tap ${icon("play", "inl")} to hear a voice, then tap its name to use it. Female/male labels are a best guess from the voice name. Preview to be sure.</p>
  ${Object.entries(groups).map(([g, list]) => `<div class="part">${esc(g)}</div>${list.map(row).join("")}`).join("")}`
    : `<p class="muted">No English voices were found on this device.</p>`}
  <div class="field" style="margin-top:16px"><span class="lbl">Tone · <b id="pt">${s.audioPitch.toFixed(2)}</b></span>
    <div class="row" style="gap:10px"><span class="small muted">Deeper</span><input id="pitch" type="range" min="0.7" max="1.4" step="0.05" value="${s.audioPitch}" style="flex:1"><span class="small muted">Lighter</span></div></div>
  <div class="field"><span class="lbl">Speed</span><div class="seg" id="rates">${RATES.map(r => `<button data-r="${r}" class="${s.audioRate === r ? "on" : ""}">${r}×</button>`).join("")}</div></div>
  ${n ? `<div class="notice small">Want more voices? <button class="ref" id="more" style="padding:0">Open voice settings</button>, or on your phone go to Settings → Text-to-speech → Speech Services by Google → Install voice data, and download English (India) and other voice packs. Then reopen this list.</div>`
      : `<div class="notice small">Voices come from your browser and device. Chrome on Android and Edge on Windows offer the most natural voices.</div>`}`, sh => {
    $$("[data-try]", sh).forEach(b => b.onclick = () => preview(b.dataset.try, sh));
    $$("[data-pick]", sh).forEach(b => b.onclick = () => {
      store.setSetting("voice", b.dataset.pick);
      $$(".vrow", sh).forEach(r => r.classList.toggle("on", r.dataset.id === b.dataset.pick));
      if (P.playing) start(P.idx); else { renderPlayerIfOpen(); preview(b.dataset.pick, sh); }
      toast("Voice selected");
    });
    $("#pitch", sh).oninput = e => { store.setSetting("audioPitch", +e.target.value); $("#pt", sh).textContent = (+e.target.value).toFixed(2); };
    $("#pitch", sh).onchange = () => (P.playing ? start(P.idx) : preview(store.s.settings.voice || cur?.id, sh));
    $$("#rates button", sh).forEach(b => b.onclick = () => {
      store.setSetting("audioRate", +b.dataset.r); $$("#rates button", sh).forEach(x => x.classList.toggle("on", x === b));
      if (P.playing) start(P.idx); else renderPlayerIfOpen();
    });
    $("#more", sh)?.addEventListener("click", () => n.openInstall().catch(() => toast("Open Android Settings → Text-to-speech")));
  });
}
const renderPlayerIfOpen = () => { if ($(".player")) renderPlayer(); };

async function preview(id, sh) {
  const wasPlaying = P.playing;
  if (wasPlaying) pause();
  $$("[data-try]", sh).forEach(b => b.classList.toggle("on", b.dataset.try === id));
  await speakAll([SAMPLE], () => $$("[data-try]", sh).forEach(b => b.classList.remove("on")), () => toast("This voice is not available. Try another or install voice data."), id);
}
