// Text-to-speech player. Android app → native TTS plugin (WebView has no speechSynthesis); web → speechSynthesis.
// A whole topic is queued up front so it keeps playing without waiting on the page; "play all" then moves on.
(function () {
  "use strict";
  const RATES = [0.8, 0.9, 1, 1.15, 1.3, 1.5];
  const native = () => (window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins?.TextToSpeech : null);
  const P = { list: [], at: 0, segs: [], idx: 0, end: 0, playing: false, gen: 0, lock: null, keep: [] };
  let opts = { rate: 1, voice: "f1", tone: "natural", onChange() {}, onError() {} };

  let voiceCache = null;
  async function voices() {
    if (voiceCache?.length) return voiceCache;
    let list = [];
    const n = native();
    if (n) {
      try { list = (await n.getSupportedVoices()).voices.map((v, index) => ({ id: v.voiceURI, name: v.name || v.voiceURI, lang: (v.lang || "").replace("_", "-"), offline: v.localService, index })); }
      catch { list = []; }
    } else if ("speechSynthesis" in window) {
      let raw = speechSynthesis.getVoices();
      if (!raw.length) raw = await new Promise(res => {
        const t = setTimeout(() => res(speechSynthesis.getVoices()), 1200);
        speechSynthesis.addEventListener("voiceschanged", () => { clearTimeout(t); res(speechSynthesis.getVoices()); }, { once: true });
      });
      list = raw.map(v => ({ id: v.voiceURI || v.name, name: v.name, lang: v.lang.replace("_", "-"), offline: v.localService, web: v }));
    }
    voiceCache = list;
    return voiceCache;
  }

  function halt() {
    P.gen++;
    const n = native();
    if (n) n.stop().catch(() => {});
    else if ("speechSynthesis" in window) speechSynthesis.cancel();
    P.keep = [];
  }

  async function speakFrom(i) {
    halt();
    const my = P.gen;
    P.idx = i; P.playing = true;
    opts.onChange();
    lockScreen(true);
    const all = await voices();
    if (my !== P.gen) return;
    const slots = window.CO.assignVoices(all);
    const want = P.list[P.at]?.voice || opts.voice; // a preview names its own voice
    const slot = slots.find(x => x.id === want) || slots[0];
    const v = slot.voice;
    const tone = window.CO.TONES.find(x => x.id === opts.tone) || window.CO.TONES[0];
    const how = s => window.CO.delivery(s, slot, tone, opts.rate);
    const part = P.segs.slice(i, P.end);
    const done = k => {
      if (my !== P.gen) return;
      if (k < part.length - 1) { P.idx = i + k + 1; opts.onChange(); }
      else finished();
    };
    const fail = e => { if (my !== P.gen) return; pause(); opts.onError(e); };
    const n = native();
    if (n) {
      part.forEach((s, k) => {
        n.speak({ text: s.text, lang: v?.lang || "en-IN", voice: v ? v.index : undefined, ...how(s), queueStrategy: k ? 1 : 0 })
          .then(() => done(k)).catch(fail);
      });
      return;
    }
    if (!("speechSynthesis" in window)) return fail(new Error("This browser cannot read aloud."));
    part.forEach((s, k) => {
      const u = new SpeechSynthesisUtterance(s.text);
      if (v?.web) u.voice = v.web;
      u.lang = v?.lang || "en-IN"; Object.assign(u, how(s));
      u.onend = () => done(k);
      u.onerror = e => { if (e.error !== "interrupted" && e.error !== "canceled") fail(new Error(e.error)); };
      P.keep.push(u); // Chrome drops onend if the utterance is garbage collected
      speechSynthesis.speak(u);
    });
  }

  function finished() {
    if (P.at + 1 < P.list.length) return openItem(P.at + 1);
    P.playing = false; P.idx = 0; lockScreen(false); opts.onChange();
  }

  function openItem(at) {
    P.at = at;
    const item = P.list[at];
    P.segs = item.segs; P.end = item.segs.length;
    speakFrom(0);
  }

  // list: [{id, title, segs}]. from = first segment, to = one past the last (only for a single item).
  function play(list, { at = 0, from = 0, to } = {}) {
    if (!list.length) return;
    P.list = list; P.at = at;
    P.segs = list[at].segs; P.end = to ?? P.segs.length;
    speakFrom(from);
  }
  function pause() { halt(); P.playing = false; lockScreen(false); opts.onChange(); }
  function toggle() { if (P.playing) pause(); else if (P.list.length) speakFrom(P.idx < P.end ? P.idx : 0); }
  function stop() { halt(); P.playing = false; P.list = []; P.segs = []; lockScreen(false); opts.onChange(); }
  function step(d) {
    if (!P.list.length) return;
    if (P.list.length > 1) { const at = P.at + d; if (at >= 0 && at < P.list.length) openItem(at); return; }
    const to = Math.max(0, Math.min(P.segs.length - 1, P.idx + d));
    P.end = P.segs.length; speakFrom(to);
  }
  function setOptions(o) { Object.assign(opts, o); if (P.playing && ("rate" in o || "voice" in o || "tone" in o)) speakFrom(P.idx); }

  async function lockScreen(on) {
    try {
      if (on && !P.lock) P.lock = await navigator.wakeLock?.request("screen");
      else if (!on && P.lock) { const l = P.lock; P.lock = null; await l.release(); }
    } catch { P.lock = null; }
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { P.lock = null; if (P.playing) lockScreen(true); } });

  window.COAudio = {
    RATES, play, pause, toggle, stop, step, voices, setOptions,
    state: () => ({ active: P.list.length > 0, playing: P.playing, id: P.list[P.at]?.id, title: P.list[P.at]?.title, seg: P.segs[P.idx], idx: P.idx, total: P.segs.length, at: P.at, count: P.list.length })
  };
})();
