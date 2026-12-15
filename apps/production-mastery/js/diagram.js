// Offline diagrams: sequence diagrams (SVG) and decision trees (nested HTML) generated from a compact text format.
window.Diagram = (() => {
  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  // "A>B:label ; B>>A:ret ; B!>C:timeout" → {>} call, {>>} dashed return, {!>} failure (red)
  function parseSeq(raw) {
    const actors = [], msgs = [];
    const add = a => { if (!actors.includes(a)) actors.push(a); return actors.indexOf(a); };
    for (const part of raw.split(/\s*;\s*/)) {
      const m = part.match(/^\s*([^>!:]+?)\s*(>>|!>|>)\s*([^:]+?)\s*:\s*(.+?)\s*$/);
      if (!m) continue;
      msgs.push({ f: add(m[1]), t: add(m[3]), k: m[2] === ">>" ? "ret" : m[2] === "!>" ? "bad" : "call", l: m[4] });
    }
    return { actors, msgs };
  }

  function seq(raw) {
    const { actors, msgs } = parseSeq(raw);
    if (!actors.length) return "";
    const w = s => s.length * 6.6 + 18;
    let colW = 128;
    for (const m of msgs) { const d = Math.max(1, Math.abs(m.f - m.t)); colW = Math.max(colW, Math.min(250, w(m.l) / d + 14)); }
    for (const a of actors) colW = Math.max(colW, Math.min(170, a.length * 7.4 + 26));
    const pad = colW / 2 + 8, W = Math.round(pad * 2 + (actors.length - 1) * colW), top = 22, rowH = 40, boxH = 32;
    const H = top + boxH + 20 + msgs.length * rowH + 16;
    const x = i => Math.round(pad + i * colW);
    let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Request flow sequence diagram">`;
    s += `<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="ah" d="M0 0 10 5 0 10z"/></marker><marker id="ahb" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="ah bad" d="M0 0 10 5 0 10z"/></marker></defs>`;
    actors.forEach((a, i) => {
      const bw = Math.min(colW - 14, Math.max(86, a.length * 7.4 + 20));
      s += `<line class="life" x1="${x(i)}" y1="${top + boxH}" x2="${x(i)}" y2="${H - 8}"/><rect class="actor" x="${x(i) - bw / 2}" y="${top}" width="${bw}" height="${boxH}" rx="9"/><text class="an" x="${x(i)}" y="${top + boxH / 2 + 4.2}" text-anchor="middle">${esc(a)}</text>`;
    });
    msgs.forEach((m, k) => {
      const y = top + boxH + 34 + k * rowH, bad = m.k === "bad", cls = "ln" + (bad ? " bad" : "") + (m.k === "ret" ? " ret" : "");
      const mk = bad ? "url(#ahb)" : "url(#ah)";
      if (m.f === m.t) {
        const cx = x(m.f); s += `<path class="${cls}" d="M${cx} ${y - 12} h34 v22 h-30" marker-end="${mk}"/><text class="lb${bad ? " bad" : ""}" x="${cx + 42}" y="${y + 1}">${esc(m.l)}</text>`;
      } else {
        const a = x(m.f), b = x(m.t), dir = b > a ? 1 : -1;
        s += `<line class="${cls}" x1="${a}" y1="${y}" x2="${b - dir * 1}" y2="${y}" marker-end="${mk}"/><text class="lb${bad ? " bad" : ""}" x="${(a + b) / 2}" y="${y - 7}" text-anchor="middle">${esc(m.l)}</text>`;
        if (bad) s += `<path d="M${b - dir * 18} ${y - 5} l8 10 M${b - dir * 10} ${y - 5} l-8 10" stroke="var(--bad)" stroke-width="2" fill="none" transform="translate(0,0)"/>`;
      }
    });
    return s + "</svg>";
  }

  // Indented lines → nested list. "YES:" / "NO:" prefixes become branch badges; text ending in "?" is a question node.
  function tree(raw) {
    const nodes = []; const stack = [{ d: -1, kids: nodes }];
    for (const line of raw.split("\n")) {
      if (!line.trim()) continue;
      const d = Math.floor(line.match(/^ */)[0].length / 2); let t = line.trim(), br = "";
      const m = t.match(/^(YES|NO|ELSE|THEN):\s*(.*)$/i); if (m) { br = m[1].toUpperCase(); t = m[2]; }
      const node = { br, t, kids: [] };
      while (stack.length && stack[stack.length - 1].d >= d) stack.pop();
      stack[stack.length - 1].kids.push(node); stack.push({ d, kids: node.kids });
    }
    const html = ns => `<ul>${ns.map(n => `<li>${n.br ? `<span class="br ${n.br === "YES" ? "y" : "n"}">${n.br}</span>` : ""}${/\?\s*$/.test(n.t) ? `<span class="q">${MD.inline(n.t)}</span>` : `<span class="act-t">${MD.inline(n.t)}</span>`}${n.kids.length ? html(n.kids) : ""}</li>`).join("")}</ul>`;
    return `<div class="tree">${html(nodes).replace(/^<ul>/, '<ul style="border:0;padding:0;margin:0">')}</div>`;
  }
  return { seq, tree };
})();
