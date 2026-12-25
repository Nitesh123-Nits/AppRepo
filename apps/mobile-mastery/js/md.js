// Tiny Markdown renderer + syntax highlighter for lesson content. No dependencies. Output is escaped; links are limited to # and https.
window.MD = (() => {
  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const WORDS = {
    dart: "abstract as assert async await base break case catch class const continue covariant default deferred do dynamic else enum export extends extension external factory false final finally for get hide if implements import in interface is late library mixin new null of on operator part required rethrow return sealed set show static super switch sync this throw true try typedef var void when while with yield",
    swift: "actor any as associatedtype async await break case catch class continue default defer deinit do else enum extension fallthrough false fileprivate final for func guard if import in indirect init inout internal is lazy let mutating nil nonisolated open operator override private protocol public repeat rethrows return self Self some static struct subscript super switch throw throws true try typealias var weak where while",
    ts: "abstract as async await break case catch class const continue default do else enum export extends false finally for from function if implements import in instanceof interface let new null of private protected public readonly return static super switch this throw true try type typeof undefined var void while yield",
    kt: "as break class continue do else false for fun if in interface is null object override package private protected public return super this throw true try typealias val var when while suspend data sealed",
    java: "abstract boolean break byte case catch char class continue default do double else enum extends final finally float for if implements import instanceof int interface long new package private protected public return short static super switch synchronized this throw throws true try void volatile while var record null false",
  };
  const kwset = {}; for (const k in WORDS) kwset[k] = new RegExp("^(?:" + WORDS[k].split(" ").join("|") + ")$");
  const alias = { dart: "dart", swift: "swift", ts: "ts", tsx: "ts", typescript: "ts", js: "ts", jsx: "ts", javascript: "ts", kotlin: "kt", kt: "kt", java: "java" };
  const LABEL = { dart: "Dart", swift: "Swift", ts: "TypeScript", tsx: "TSX", typescript: "TypeScript", js: "JavaScript", jsx: "JSX", javascript: "JavaScript", kt: "Kotlin", kotlin: "Kotlin", java: "Java", bash: "Shell", sh: "Shell", yaml: "YAML", yml: "YAML", json: "JSON", text: "Text", xml: "XML", gradle: "Gradle", properties: "Properties" };

  function hl(code, lang) {
    lang = (lang || "").toLowerCase();
    let rules, kw = null;
    if (["bash", "sh", "shell", "console"].includes(lang)) rules = [["c", /(?:^|\s)#.*$/m], ["s", /"(?:\\.|[^"\\])*"|'[^']*'/], ["f", /(?:^|\s)--?[A-Za-z][\w.-]*/], ["n", /\$\{?\w+\}?/]];
    else if (["yaml", "yml", "properties", "toml"].includes(lang)) rules = [["c", /(?:^|\s)#.*$/m], ["f", /^\s*-?\s*[\w./-]+(?=\s*[:=])/m], ["s", /"(?:\\.|[^"\\])*"|'[^']*'/], ["n", /\b\d+(?:\.\d+)?\b/], ["k", /\b(?:true|false|null)\b/]];
    else if (lang === "json") rules = [["f", /"(?:\\.|[^"\\])*"(?=\s*:)/], ["s", /"(?:\\.|[^"\\])*"/], ["n", /-?\b\d+(?:\.\d+)?\b/], ["k", /\b(?:true|false|null)\b/]];
    else if (alias[lang]) {
      kw = kwset[alias[lang]];
      rules = [["c", /\/\/.*$|\/\*[\s\S]*?\*\//m], ["s", /"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`[^`]*`/], ["f", /@[A-Za-z]\w*/], ["n", /\b\d[\d_]*(?:\.\d+)?\b/], ["t", /\b[A-Z][A-Za-z0-9_]*\b/], ["w", /\b[a-z_]\w*\b/]];
    } else return esc(code);
    // Rules become one alternation; plain groups are made non-capturing so only the rule index capture remains.
    const re = new RegExp(rules.map(r => "(" + r[1].source.replace(/(?<!\\)\((?!\?)/g, "(?:") + ")").join("|"), "gm");
    let out = "", last = 0, m;
    while ((m = re.exec(code))) {
      if (m[0] === "") { re.lastIndex++; continue; }
      let idx = 1; while (m[idx] === undefined) idx++;
      const cls = rules[idx - 1][0]; let tok = m[0], pre = "";
      if ((cls === "c" || cls === "f") && /^\s/.test(tok)) { pre = tok.match(/^\s*/)[0]; tok = tok.slice(pre.length); }
      out += esc(code.slice(last, m.index)) + esc(pre);
      if (cls === "w") out += kw && kw.test(tok) ? `<span class="t-k">${esc(tok)}</span>` : esc(tok);
      else if (cls === "t") out += kw && kw.test(tok) ? `<span class="t-k">${esc(tok)}</span>` : `<span class="t-t">${esc(tok)}</span>`;
      else out += `<span class="t-${cls}">${esc(tok)}</span>`;
      last = m.index + m[0].length;
    }
    return out + esc(code.slice(last));
  }

  const codeBlock = (code, lang, title = "") => {
    const label = title || LABEL[(lang || "").toLowerCase()] || lang || "";
    return `<pre class="code"><div class="hd"><span>${esc(label)}</span><span class="sp"></span><button class="cp" data-a="copy" aria-label="Copy code">Copy</button></div><code>${hl(code, lang)}</code></pre>`;
  };

  function inline(t) {
    t = esc(t);
    const codes = []; t = t.replace(/`([^`]+)`/g, (_, c) => (codes.push(c), `\u0000${codes.length - 1}\u0000`));
    t = t.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>");
    t = t.replace(/\[([^\]]+)\]\((#[^)\s]+|https:\/\/[^)\s]+)\)/g, (_, a, h) => `<a href="${h}"${h[0] === "#" ? "" : ' target="_blank" rel="noopener noreferrer"'}>${a}</a>`);
    return t.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[i]}</code>`);
  }

  function render(src) {
    const lines = src.replace(/\r/g, "").split("\n"); let out = "", i = 0;
    const isTable = j => /^\s*\|.*\|\s*$/.test(lines[j] || "") && /^\s*\|[\s:|-]+\|\s*$/.test(lines[j + 1] || "");
    while (i < lines.length) {
      const l = lines[i];
      if (!l.trim()) { i++; continue; }
      let m;
      if ((m = l.match(/^```\s*([\w-]*)\s*(.*)$/))) {
        const body = []; i++;
        while (i < lines.length && !/^```/.test(lines[i])) body.push(lines[i++]); i++;
        out += codeBlock(body.join("\n"), m[1], m[2]); continue;
      }
      if ((m = l.match(/^(#{3,4})\s+(.*)$/))) { out += `<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`; i++; continue; }
      if (/^---+$/.test(l.trim())) { out += "<hr>"; i++; continue; }
      if (isTable(i)) {
        const row = s => s.trim().replace(/^\||\|$/g, "").split("|").map(c => c.trim());
        const head = row(lines[i]); i += 2; const rows = [];
        while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) rows.push(row(lines[i++]));
        out += `<div class="tw"><table><thead><tr>${head.map(h => `<th>${inline(h)}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`; continue;
      }
      if (/^>/.test(l)) {
        const q = []; while (i < lines.length && /^>/.test(lines[i])) q.push(lines[i++].replace(/^>\s?/, ""));
        const k = q[0].match(/^\[!(TIP|NOTE|WARN)\]\s*(.*)$/);
        if (k) { const cls = { TIP: "tip", NOTE: "note", WARN: "warn" }[k[1]], t = { TIP: "Tip", NOTE: "Note", WARN: "Version note" }[k[1]]; q[0] = k[2]; out += `<div class="callout ${cls}"><b class="t">${t}</b>${render(q.join("\n"))}</div>`; }
        else out += `<blockquote>${render(q.join("\n"))}</blockquote>`;
        continue;
      }
      if (/^\s*([-*]|\d+\.)\s+/.test(l)) {
        const ord = /^\s*\d+\./.test(l); const items = [];
        while (i < lines.length && (/^\s*([-*]|\d+\.)\s+/.test(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length))) {
          const mm = lines[i].match(/^(\s*)([-*]|\d+\.)\s+(.*)$/);
          if (mm && mm[1].length < 2) items.push({ t: mm[3], sub: [] }); else if (mm) items[items.length - 1].sub.push(mm[3]); else items[items.length - 1].t += " " + lines[i].trim();
          i++;
        }
        const tag = ord ? "ol" : "ul";
        out += `<${tag}>${items.map(it => `<li>${inline(it.t)}${it.sub.length ? `<ul>${it.sub.map(s => `<li>${inline(s)}</li>`).join("")}</ul>` : ""}</li>`).join("")}</${tag}>`; continue;
      }
      const p = []; while (i < lines.length && lines[i].trim() && !/^(```|#{3,4}\s|>|\s*([-*]|\d+\.)\s+|\s*\|.*\|\s*$|---+$)/.test(lines[i])) p.push(lines[i++]);
      if (!p.length) p.push(lines[i++]);
      out += `<p>${inline(p.join(" "))}</p>`;
    }
    return out;
  }
  return { esc, hl, render, inline, codeBlock };
})();
