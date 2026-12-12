// Animated walkthroughs: draws a scene from window.SCENES, moves a packet along each hop and narrates it.
(() => {
  "use strict";
  const COL = [60, 180, 300], ROW = 100, W = 360, BW = 104, BH = 64;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const ICON = {
    client: '<rect x="-6" y="-9" width="12" height="18" rx="2"/><path d="M-2 6h4"/>',
    lb: '<path d="M0-9v5M0-4l-8 8M0-4l8 8M0-4v8"/><circle cx="-8" cy="7" r="2"/><circle cx="0" cy="7" r="2"/><circle cx="8" cy="7" r="2"/>',
    gw: '<path d="M-9 9V-2a9 8 0 0 1 18 0V9M-4 9V0a4 4 0 0 1 8 0v9"/>',
    svc: '<rect x="-9" y="-8" width="18" height="7" rx="2"/><rect x="-9" y="2" width="18" height="7" rx="2"/><path d="M-5-4.5h.1M-5 5.5h.1"/>',
    cache: '<path d="M2-10L-7 2h6l-2 8 10-12h-6z"/>',
    db: '<ellipse cx="0" cy="-6" rx="8" ry="3.5"/><path d="M-8-6V6c0 2 4 3.5 8 3.5S8 8 8 6V-6M-8 0c0 2 4 3.5 8 3.5S8 2 8 0"/>',
    queue: '<rect x="-10" y="-6" width="20" height="12" rx="2"/><path d="M-4-6V6M2-6V6"/>',
    worker: '<circle r="4"/><path d="M0-10v3M0 7v3M-10 0h3M7 0h3M-7-7l2 2M5 5l2 2M-7 7l2-2M5-5l2-2"/>',
    store: '<path d="M-9-7h18l-2.5 16h-13zM-9-7c0-2.5 18-2.5 18 0"/>',
    cdn: '<circle r="9"/><path d="M-9 0h18M0-9c6 5 6 13 0 18M0-9c-6 5-6 13 0 18"/>',
    dns: '<path d="M-9-9h13l5 5-5 5h-13zM-4 1v9"/>',
    ext: '<path d="M-6 6a5 5 0 0 1 0-10 7 7 0 0 1 13 1 4.5 4.5 0 0 1-1 9z"/>',
    search: '<circle cx="-2" cy="-2" r="6"/><path d="M3 3l6 6"/>'
  };
  const UI = { play: '<path d="M7 5l12 7-12 7z" fill="currentColor"/>', pause: '<path d="M8 5v14M16 5v14" stroke-width="3"/>', prev: '<path d="M18 5l-9 7 9 7zM6 5v14"/>', next: '<path d="M6 5l9 7-9 7zM18 5v14"/>', full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>' };
  const ui = n => `<svg viewBox="0 0 24 24">${UI[n]}</svg>`;

  let V = null; // the mounted player
  let pending = null; // where to continue when the dock reopens a video
  let left = null; // where the video that is paused in the dock was left

  const center = n => ({ x: COL[n.x], y: 46 + n.y * ROW });
  const hits = (p, c) => Math.abs(p.x - c.x) < BW / 2 + 3 && Math.abs(p.y - c.y) < BH / 2 + 3;

  // Path between two nodes: straight if nothing is in the way, otherwise a curve around the blocker.
  function route(nodes, a, b) {
    const [u, v] = a < b ? [a, b] : [b, a];
    const p = center(nodes[u]), q = center(nodes[v]);
    const others = Object.keys(nodes).filter(k => k !== u && k !== v).map(k => center(nodes[k]));
    const dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy) || 1, mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
    let best = null;
    for (const off of [0, 45, -45, 75, -75, 110, -110, 150, -150, 200, -200]) {
      const c = { x: mx - (dy / len) * off, y: my + (dx / len) * off };
      let bad = 0;
      for (let t = 0.05; t < 1; t += 0.05) {
        const s = { x: (1 - t) ** 2 * p.x + 2 * t * (1 - t) * c.x + t * t * q.x, y: (1 - t) ** 2 * p.y + 2 * t * (1 - t) * c.y + t * t * q.y };
        if (s.x < 3 || s.x > W - 3 || s.y < 2) bad += 1;
        if (others.some(o => hits(s, o))) bad += 2;
      }
      if (!best || bad < best.bad) best = { bad, c };
      if (!bad) break;
    }
    const { c } = best;
    // Curve is stored from u to v; flip it when travelling the other way.
    return a === u ? `M${p.x} ${p.y}Q${c.x} ${c.y} ${q.x} ${q.y}` : `M${q.x} ${q.y}Q${c.x} ${c.y} ${p.x} ${p.y}`;
  }

  function wrap(label) {
    const lines = [""];
    for (const w of label.split(" ")) {
      const cur = lines[lines.length - 1];
      if (cur && (cur + " " + w).length > 16) lines.push(w); else lines[lines.length - 1] = cur ? cur + " " + w : w;
    }
    return lines.slice(0, 2);
  }

  function draw() {
    const { scene } = V, flow = scene.flows[V.f], step = flow.steps[V.s];
    const nodes = scene.nodes, used = new Set(), edges = new Map();
    for (const st of flow.steps) { used.add(st.from); for (const t of st.to) { used.add(t); edges.set([st.from, t].sort().join(), [st.from, t]); } }
    const active = new Set([step.from, ...step.to]);
    const H = 92 + Math.max(...Object.values(nodes).map(n => n.y)) * ROW;
    const paths = step.to.map(t => route(nodes, step.from, t));
    let svg = [...edges.values()].map(([a, b]) => `<path class="vx-edge" d="${route(nodes, a, b)}"/>`).join("");
    svg += paths.map(d => `<path class="vx-hot ${step.type}" d="${d}"/>`).join("");
    for (const [id, n] of Object.entries(nodes)) {
      const c = center(n), lines = wrap(n.label);
      svg += `<g class="vx-node ${n.kind} ${active.has(id) ? "on" : used.has(id) ? "" : "off"}" transform="translate(${c.x} ${c.y})">
        <rect x="${-BW / 2}" y="${-BH / 2}" width="${BW}" height="${BH}" rx="12"/>
        <g class="vx-ico" transform="translate(0 ${lines.length > 1 ? -15 : -10})">${ICON[n.kind]}</g>
        ${lines.map((l, i) => `<text y="${(lines.length > 1 ? 9 : 17) + i * 13}">${esc(l)}</text>`).join("")}</g>`;
    }
    svg += paths.map((d, i) => [0, 1, 2].map(k => `<circle class="vx-pkt ${step.type}" r="${k ? 4 - k : 5.5}" data-p="${i}" data-k="${k}"/>`).join("")).join("");
    svg += `<g class="vx-tag ${step.type}"><rect rx="9" height="20"/><text>${esc(step.label)}</text></g>`;
    const el = V.el.querySelector("svg.vx-stage");
    el.setAttribute("viewBox", `0 0 ${W} ${H}`);
    el.innerHTML = svg;

    // Put the label beside the hop (or beside the working node), clamped inside the stage.
    const hot = el.querySelectorAll(".vx-hot");
    let at;
    if (hot.length) { const m = hot[0].getPointAtLength(hot[0].getTotalLength() / 2); at = { x: m.x, y: m.y }; }
    else { const c = center(nodes[step.from]); at = { x: c.x, y: c.y + BH / 2 + 8 }; }
    const tag = el.querySelector(".vx-tag"), txt = tag.querySelector("text");
    const tw = Math.min(W - 8, (txt.getComputedTextLength() || step.label.length * 6) + 18);
    const x = Math.max(4 + tw / 2, Math.min(W - 4 - tw / 2, at.x)), y = Math.max(11, Math.min(H - 11, at.y));
    tag.setAttribute("transform", `translate(${x} ${y})`);
    const rect = tag.querySelector("rect"); rect.setAttribute("x", -tw / 2); rect.setAttribute("y", -10); rect.setAttribute("width", tw);

    V.anim = { hot: [...hot], pk: [...el.querySelectorAll(".vx-pkt")] };
    V.clock = V.playing ? 0 : 0.5 * period();
    animate();

    V.el.querySelector(".vx-say").innerHTML = `<b>Step ${V.s + 1} of ${flow.steps.length}</b>${esc(step.say)}`;
    V.el.querySelectorAll("[data-flow]").forEach(b => b.classList.toggle("on", +b.dataset.flow === V.f));
    V.el.querySelector(".vx-bar i").style.width = ((V.s + 1) / flow.steps.length) * 100 + "%";
    V.el.querySelector(".vx-steps").innerHTML = flow.steps.map((st, i) => `<li><button data-step="${i}" class="${i === V.s ? "on" : ""}">${esc(st.say)}</button></li>`).join("");
    sync();
  }

  // Play/pause state only: never redraws the stage, so a pause freezes the frame on screen.
  function sync() {
    V.el.querySelector('[data-v="toggle"]').innerHTML = ui(V.playing ? "pause" : "play");
    V.el.classList.toggle("playing", V.playing);
    window.Listen.refresh();
  }

  const period = () => 1500 / Math.min(1.5, window.Listen.rate);

  // Packets travel along the hop again and again, only while the video is playing.
  function animate() {
    cancelAnimationFrame(V.raf);
    let last = performance.now();
    const frame = () => {
      const { hot, pk } = V.anim, k = (V.clock / period()) % 1;
      for (const c of pk) {
        const path = hot[+c.dataset.p];
        if (!path) continue;
        const t = Math.max(0, Math.min(1, k * 1.15 - +c.dataset.k * 0.06));
        const pt = path.getPointAtLength(path.getTotalLength() * t);
        c.setAttribute("cx", pt.x); c.setAttribute("cy", pt.y);
      }
    };
    const tick = now => {
      if (!V?.playing) return;
      V.clock += Math.max(0, now - last); last = now;
      frame(); V.raf = requestAnimationFrame(tick);
    };
    frame();
    if (V.playing) V.raf = requestAnimationFrame(tick);
  }

  const seconds = text => 0.9 + text.split(/\s+/).length / (2.6 * window.Listen.rate);
  const narration = () => (V.s === 0 ? V.scene.flows[V.f].title + ". " : "") + V.scene.flows[V.f].steps[V.s].say;

  function halt() { if (V) { V.token++; clearTimeout(V.timer); cancelAnimationFrame(V.raf); } }
  function pause() {
    if (!V || !V.playing) return;
    halt(); V.playing = false; window.Listen.hush(); release(); sync();
  }

  // What the dock shows and controls while this video is the thing playing.
  function source(player) {
    return {
      get title() { return player.title; },
      get sub() { return `Video · step ${player.s + 1} of ${player.scene.flows[player.f].steps.length}`; },
      get playing() { return player.playing; },
      get progress() { return (player.s + 1) / player.scene.flows[player.f].steps.length; },
      get hidden() { return player.onScreen; }, // the card has its own controls
      toggle: () => (player.playing ? pause() : play()),
      pause, restart: () => { player.pos = 0; play(); },
      prev: () => move(-1), next: () => move(1),
      goto: () => player.el.scrollIntoView({ behavior: "smooth", block: "start" }),
      close: () => { pause(); player.src = null; }
    };
  }

  // fresh: start the current step over. Otherwise continue from the word where it was paused.
  function play() {
    const resumed = V.started && !V.playing;
    halt(); V.playing = true; V.started = true; acquire();
    if (!V.src) V.src = source(V);
    window.Listen.source(V.src);
    if (resumed) { sync(); animate(); } else draw();
    const token = V.token, player = V, full = narration();
    const from = player.pos < full.length ? player.pos : 0, text = full.slice(from);
    const began = Date.now(), min = from ? 300 : 1800 / Math.min(1.5, window.Listen.rate);
    const next = () => { if (V !== player || token !== V.token) return; clearTimeout(V.timer); V.timer = setTimeout(advance, Math.max(350, min - (Date.now() - began))); };
    if (V.muted || !window.Listen.supported()) { V.timer = setTimeout(next, seconds(text) * 1000); return; }
    window.Listen.speak(text, {
      boundary: i => { if (V === player && token === V.token) V.pos = from + i; },
      end: next,
      error: () => { if (V === player && token === V.token) { V.muted = true; soundLabel(); play(); } }
    });
  }

  function advance() {
    if (!V || !V.playing) return;
    V.pos = 0;
    if (V.s + 1 < V.scene.flows[V.f].steps.length) V.s++;
    else if (V.f + 1 < V.scene.flows.length) { V.f++; V.s = 0; }
    else { halt(); V.playing = false; V.started = false; release(); sync(); V.onFinished?.(); return; }
    play();
  }

  function jump(f, s) {
    const was = V.playing;
    halt(); window.Listen.hush(); V.f = f; V.s = s; V.pos = 0; V.started = false;
    if (was) play(); else draw();
  }

  function move(d) {
    const flows = V.scene.flows;
    if (d < 0) return V.s ? jump(V.f, V.s - 1) : V.f ? jump(V.f - 1, flows[V.f - 1].steps.length - 1) : jump(0, 0);
    if (V.s + 1 < flows[V.f].steps.length) jump(V.f, V.s + 1); else if (V.f + 1 < flows.length) jump(V.f + 1, 0);
  }

  async function acquire() { if (V && !V.lock) try { V.lock = await navigator.wakeLock?.request("screen"); V.lock?.addEventListener("release", () => V && (V.lock = null)); } catch {} }
  function release() { try { V?.lock?.release(); } catch {} if (V) V.lock = null; }
  const soundLabel = () => { V.el.querySelector('[data-v="mute"]').textContent = V.muted ? "Sound off" : "Sound on"; };

  function onClick(e) {
    const b = e.target.closest("button"); if (!b) return;
    const d = b.dataset, flows = V.scene.flows;
    if (d.flow !== undefined) return jump(+d.flow, 0);
    if (d.step !== undefined) return jump(V.f, +d.step);
    if (d.v === "toggle") {
      if (V.playing) return pause();
      if (V.f === flows.length - 1 && V.s === flows[V.f].steps.length - 1) { V.f = 0; V.s = 0; }
      return play();
    }
    if (d.v === "prev") return move(-1);
    if (d.v === "next") return move(1);
    if (d.v === "mute") { V.muted = !V.muted; V.pos = 0; soundLabel(); window.Listen.hush(); if (V.playing) play(); }
    if (d.v === "voice") { pause(); window.Listen.open("voice"); }
    if (d.v === "full") { V.el.classList.toggle("full"); document.body.classList.toggle("vx-lock", V.el.classList.contains("full")); }
  }

  function mount(el, id, opts = {}) {
    unmount();
    const scene = window.SCENES[id];
    if (!scene) return;
    el.className = "vx";
    el.innerHTML = `<div class="vx-head"><span class="kicker">▶ Video walkthrough</span><button data-v="full" aria-label="Full screen">${ui("full")}</button></div>
      <div class="vx-flows">${scene.flows.map((f, i) => `<button data-flow="${i}">${esc(f.title)}</button>`).join("")}</div>
      <div class="vx-screen"><svg class="vx-stage" role="img" aria-label="Animated request flow"></svg></div>
      <div class="vx-bar"><i></i></div>
      <p class="vx-say" aria-live="polite"></p>
      <div class="vx-ctrl"><button data-v="mute">Sound on</button><button data-v="prev" aria-label="Previous step">${ui("prev")}</button><button class="vx-play" data-v="toggle" aria-label="Play or pause"></button><button data-v="next" aria-label="Next step">${ui("next")}</button><button data-v="voice">Voice</button></div>
      <div class="vx-legend"><span class="req">Request</span><span class="res">Response</span><span class="async">Async</span></div>
      <details class="vx-script"><summary>All steps as text</summary><ol class="vx-steps"></ol></details>`;
    el.onclick = onClick;
    const reopen = pending?.id === id;
    const at = reopen ? pending : left?.id === id ? left : null;
    pending = null;
    V = { el, scene, id, open: opts.open, title: opts.title || "Video", f: at?.f || 0, s: at?.s || 0, pos: at?.pos || 0, clock: 0, started: false, playing: false, muted: at?.muted || false, onScreen: true, src: null, token: 0, onFinished: opts.onFinished };
    const player = V;
    V.watch = new IntersectionObserver(([e]) => { player.onScreen = e.intersectionRatio >= 0.35; window.Listen.refresh(); }, { threshold: [0, 0.35, 0.7] });
    V.watch.observe(el);
    if (at) { left = null; V.src = source(V); window.Listen.source(V.src); } // the dock now follows this card again
    draw();
    if (opts.autoplay || reopen) play();
  }

  // Leaving the page pauses the video. It stays in the dock, so one tap brings it back where it was.
  function unmount() {
    if (!V) return;
    const was = V;
    pause(); halt(); release(); was.watch.disconnect();
    V = null; document.body.classList.remove("vx-lock");
    if (!window.Listen.owns(was.src)) return; // the reader has taken over since
    const at = { id: was.id, f: was.f, s: was.s, pos: was.pos, muted: was.muted };
    left = at;
    const back = () => {
      if (V?.id === at.id) { V.f = at.f; V.s = at.s; V.pos = at.pos; V.started = false; play(); return V.el.scrollIntoView({ behavior: "smooth" }); }
      pending = at; window.Listen.source(null); was.open?.();
    };
    window.Listen.source({ title: was.title, sub: "Video", playing: false, progress: (was.s + 1) / was.scene.flows[was.f].steps.length, hidden: false,
      toggle: back, goto: back, prev: back, next: back, restart() {}, pause() {}, close() { left = null; } });
  }

  function exitFull() { if (!V?.el.classList.contains("full")) return false; V.el.classList.remove("full"); document.body.classList.remove("vx-lock"); return true; }

  window.CodexVideo = { mount, unmount, pause, exitFull, has: id => !!window.SCENES[id] };
})();
