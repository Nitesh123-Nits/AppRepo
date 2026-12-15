// Tiny Markdown renderer + syntax highlighter + command classifier (read-only vs mutating). No dependencies.
window.MD = (() => {
  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const WORDS = {
    java: "abstract assert boolean break byte case catch char class continue default do double else enum extends final finally float for if implements import instanceof int interface long new package private protected public return short static super switch synchronized this throw throws try void volatile while var record sealed permits yield null true false",
    go: "break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var nil true false",
    rust: "as async await break const continue crate dyn else enum extern fn for if impl in let loop match mod move mut pub ref return self Self static struct trait type unsafe use where while true false",
    js: "async await break case catch class const continue default do else export extends finally for function if import in instanceof let new null of return static super switch this throw try typeof undefined var void while yield true false",
    py: "and as assert async await break class continue def del elif else except finally for from global if import in is lambda None nonlocal not or pass raise return try while with yield True False",
    sql: "select from where join left right inner outer on group by order having limit offset insert into values update set delete create alter drop table index unique primary key foreign references explain analyze with as and or not null is in exists case when then else end union all distinct begin commit rollback lock for share nowait skip locked using cascade add column view default check grant revoke",
    cs: "abstract async await bool break case catch class const continue default do double else enum event finally float for foreach if in int interface internal is lock long namespace new null override private protected public readonly return sealed static string struct switch this throw try using var virtual void while true false",
    kt: "as break class continue do else for fun if in interface is null object override package private protected public return super this throw try typealias val var when while suspend data true false",
  };
  const kwset = {}; for (const k in WORDS) kwset[k] = new RegExp("^(?:" + WORDS[k].split(" ").join("|") + ")$", k === "sql" ? "i" : "");
  const alias = { java: "java", kotlin: "kt", kt: "kt", go: "go", rust: "rust", rs: "rust", js: "js", javascript: "js", ts: "js", typescript: "js", node: "js", python: "py", py: "py", sql: "sql", csharp: "cs", cs: "cs", php: "js" };

  function hl(code, lang) {
    lang = (lang || "").toLowerCase();
    let rules, kw = null;
    if (["bash", "sh", "shell", "zsh", "console"].includes(lang)) rules = [["c", /(^|\s)#.*$/m], ["s", /"(?:\\.|[^"\\])*"|'[^']*'/], ["f", /(^|\s)--?[A-Za-z][\w.-]*/], ["n", /\$\{?\w+\}?/], ["n", /\b\d+(?:\.\d+)?[a-zA-Z%]*\b/]];
    else if (lang === "promql" || lang === "logql") rules = [["c", /#.*$/m], ["s", /"(?:\\.|[^"\\])*"|`[^`]*`/], ["k", /\b(?:by|without|on|ignoring|offset|and|or|unless|group_left|group_right|bool)\b/], ["f", /\b[a-zA-Z_:][\w:]*(?=\()/], ["n", /\b\d+(?:\.\d+)?[smhdwy%]?\b/]];
    else if (["yaml", "yml", "toml", "ini", "properties", "conf"].includes(lang)) rules = [["c", /(^|\s)#.*$/m], ["f", /^\s*-?\s*[\w./-]+(?=\s*[:=])/m], ["s", /"(?:\\.|[^"\\])*"|'[^']*'/], ["n", /\b\d+(?:\.\d+)?[a-zA-Z%]*\b/], ["k", /\b(?:true|false|null)\b/]];
    else if (lang === "json") rules = [["f", /"(?:\\.|[^"\\])*"(?=\s*:)/], ["s", /"(?:\\.|[^"\\])*"/], ["n", /-?\b\d+(?:\.\d+)?\b/], ["k", /\b(?:true|false|null)\b/]];
    else if (alias[lang]) {
      const a = alias[lang]; kw = kwset[a];
      rules = [["c", a === "sql" ? /--.*$|\/\*[\s\S]*?\*\//m : a === "py" ? /#.*$/m : /\/\/.*$|\/\*[\s\S]*?\*\//m], ["s", a === "py" || a === "sql" || a === "js" ? /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`[^`]*`/ : /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])'|`[^`]*`/], ["f", /@[A-Za-z]\w*/], ["n", /\b\d[\d_]*(?:\.\d+)?[a-zA-Z]*\b/], ["w", /\b[A-Za-z_]\w*\b/]];
    } else return esc(code);
    const src = rules.map(r => "(" + r[1].source.replace(/(?<!\\)\((?!\?)/g, "(?:") + ")").join("|");
    const re = new RegExp(src, "gm"); let out = "", last = 0, m;
    while ((m = re.exec(code))) {
      if (m[0] === "") { re.lastIndex++; continue; }
      let idx = 1; while (m[idx] === undefined) idx++;
      const [cls] = rules[idx - 1]; let tok = m[0], pre = "";
      if ((cls === "c" || cls === "f") && /^\s/.test(tok) && cls === "c") { pre = tok.match(/^\s*/)[0]; tok = tok.slice(pre.length); }
      else if (cls === "f" && /^\s/.test(tok) && lang !== "promql" && lang !== "yaml" && lang !== "yml") { pre = tok.match(/^\s*/)[0]; tok = tok.slice(pre.length); }
      out += esc(code.slice(last, m.index)) + esc(pre);
      if (cls === "w") out += kw && kw.test(tok) ? `<span class="t-k">${esc(tok)}</span>` : esc(tok);
      else out += `<span class="t-${cls}">${esc(tok)}</span>`;
      last = m.index + m[0].length;
    }
    return out + esc(code.slice(last));
  }

  // Read-only vs mutating vs heavy classification of shell/SQL commands (heuristic; explicit labels in the command library win).
  const MUT = /\b(kubectl\s+(delete|scale|rollout\s+(undo|restart)|apply|patch|edit|drain|cordon|uncordon|set|annotate|label|replace|create|taint)|helm\s+(rollback|upgrade|uninstall|install)|docker\s+(rm|restart|kill|stop|prune|exec\s+.*\brm)|systemctl\s+(restart|stop|start|reload)|kill\s|pkill|killall|rm\s|redis-cli.*\b(flushall|flushdb|del|unlink|config\s+set|expire|set|shutdown|failover)\b|jcmd\s+\S+\s+(GC\.run|System\.gc|VM\.set_flag|Thread\.dump_to_file|JFR\.start)|kafka-(topics|consumer-groups|configs)\.sh.*(--delete|--alter|--reset-offsets\s+.*--execute)|UPDATE\s|DELETE\s+FROM|INSERT\s+INTO|ALTER\s|DROP\s|TRUNCATE\s|VACUUM\s+FULL|REINDEX|CREATE\s+INDEX|pg_terminate_backend|pg_cancel_backend|KILL\s+\d|ansible-playbook|iptables\s+-[AID]|sysctl\s+-w|curl\s+.*-X\s*(POST|PUT|DELETE|PATCH))/i;
  const HEAVY = /\b(jmap\s+.*-dump|jcmd\s+\S+\s+(GC\.heap_dump|GC\.class_histogram|JFR\.|VM\.native_memory)|gcore|tcpdump|strace|perf\s+record|async-profiler|profiler\.sh|EXPLAIN\s+ANALYZE|redis-cli.*\b(keys\s+\*|--bigkeys|--scan)|kubectl\s+debug|kubectl\s+exec)/i;
  const classify = c => MUT.test(c) ? "mut" : HEAVY.test(c) ? "hv" : "ro";
  const LABEL = { ro: "read-only", hv: "adds load", mut: "changes state" };
  const ICON = (n) => `<svg class="i" viewBox="0 0 24 24">${PATH[n]}</svg>`;
  const PATH = window.ICONS || {};

  const codeBlock = (code, lang, opts = {}) => {
    const kind = opts.kind || (["bash", "sh", "shell", "console"].includes(lang) ? classify(code) : null);
    const badge = kind ? `<span class="${kind === "mut" ? "mut" : kind === "hv" ? "mut hv" : "ro"}">${LABEL[kind]}</span>` : "";
    const term = ["bash", "sh", "shell", "console", "out", "output", "text", "log"].includes(lang) ? " term" : "";
    const label = opts.title || (lang && !["out", "output", "text"].includes(lang) ? lang : lang === "out" || lang === "output" ? "output" : "");
    return `<pre class="code${term}"><div class="hd"><span>${esc(label)}</span>${badge}<span class="sp"></span><button class="cp" data-a="copy" aria-label="Copy"><svg class="i" viewBox="0 0 24 24">${window.ICONS.copy}</svg>Copy</button></div><code>${hl(code, lang)}</code></pre>`;
  };

  function inline(t) {
    t = esc(t);
    const codes = []; t = t.replace(/`([^`]+)`/g, (_, c) => (codes.push(c), `\u0000${codes.length - 1}\u0000`));
    t = t.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>");
    t = t.replace(/\[([^\]]+)\]\((#[^)]+|https?:[^)]+)\)/g, (_, a, h) => `<a href="${h}"${h[0] === "#" ? "" : ' target="_blank" rel="noopener"'}>${a}</a>`);
    return t.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[i]}</code>`);
  }

  function render(src) {
    const lines = src.replace(/\r/g, "").split("\n"); let out = "", i = 0;
    const isTable = j => /^\s*\|.*\|\s*$/.test(lines[j] || "") && /^\s*\|[\s:|-]+\|\s*$/.test(lines[j + 1] || "");
    while (i < lines.length) {
      let l = lines[i];
      if (!l.trim()) { i++; continue; }
      let m;
      if ((m = l.match(/^```\s*([\w-]*)\s*(.*)$/))) {
        const body = []; i++;
        while (i < lines.length && !/^```/.test(lines[i])) body.push(lines[i++]); i++;
        out += codeBlock(body.join("\n"), m[1], { title: m[2] }); continue;
      }
      if ((m = l.match(/^(#{2,4})\s+(.*)$/))) { const n = m[1].length; out += `<h${n}>${inline(m[2])}</h${n}>`; i++; continue; }
      if (/^---+$/.test(l.trim())) { out += "<hr>"; i++; continue; }
      if (isTable(i)) {
        const row = s => s.trim().replace(/^\||\|$/g, "").split("|").map(c => c.trim());
        const head = row(lines[i]); i += 2; const rows = [];
        while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) rows.push(row(lines[i++]));
        out += `<div class="tw"><table><thead><tr>${head.map(h => `<th>${inline(h)}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`; continue;
      }
      if (/^>/.test(l)) {
        const q = []; while (i < lines.length && /^>/.test(lines[i])) q.push(lines[i++].replace(/^>\s?/, ""));
        const k = q[0].match(/^\[!(TIP|NOTE|WARN|DANGER)\]\s*(.*)$/);
        if (k) { const cls = { TIP: "tip", NOTE: "tip", WARN: "warn", DANGER: "danger" }[k[1]]; const t = { TIP: "Tip", NOTE: "Note", WARN: "Careful", DANGER: "Danger" }[k[1]]; q[0] = k[2]; out += `<div class="callout ${cls}"><b class="t">${t}</b>${render(q.join("\n"))}</div>`; }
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
      const p = []; while (i < lines.length && lines[i].trim() && !/^(```|#{2,4}\s|>|\s*([-*]|\d+\.)\s+|\s*\|.*\|\s*$|---+$)/.test(lines[i])) p.push(lines[i++]);
      if (!p.length) { p.push(lines[i++]); }
      out += `<p>${inline(p.join(" "))}</p>`;
    }
    return out;
  }
  return { esc, hl, render, inline, codeBlock, classify, LABEL };
})();
