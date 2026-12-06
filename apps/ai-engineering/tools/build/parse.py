"""Parse the book's markdown into a structure shared by the PDF and PWA builds."""
import re, html, glob, os
import markdown
from pygments import highlight
from pygments.lexers import get_lexer_by_name, TextLexer
from pygments.formatters import HtmlFormatter

CONTENT = os.path.join(os.path.dirname(__file__), "..", "content")
ACCENT = "#3B3B98"
AMBER = "#C8892B"
INK = "#23263A"

def esc(s): return html.escape(s, quote=True)

def wrap(text, width):
    words, lines, cur = text.split(), [], ""
    for w in words:
        if len(cur) + len(w) + (1 if cur else 0) > width:
            lines.append(cur); cur = w
        else:
            cur = (cur + " " + w) if cur else w
    if cur: lines.append(cur)
    return lines or [""]

def flow_svg(title, steps, kind="flow"):
    W, x0, bw = 520, 46, 460
    lh, pad, gap = 17, 10, 22 if kind == "flow" else 6
    y, parts = 8, []
    n = len(steps)
    for i, s in enumerate(steps):
        lines = wrap(s, 58)
        h = pad * 2 + lh * len(lines) - 4
        if kind == "flow":
            fill, stroke = "#FFFFFF", "#D9D4EC"
            parts.append(f'<circle cx="22" cy="{y + h/2:.1f}" r="12" fill="{ACCENT}"/>'
                         f'<text x="22" y="{y + h/2 + 4:.1f}" text-anchor="middle" font-size="11" '
                         f'font-weight="700" fill="#fff">{i+1}</text>')
        else:
            t = i / max(1, n - 1)
            # interpolate light indigo -> light amber
            c1, c2 = (232, 231, 246), (246, 236, 218)
            rgb = tuple(int(c1[k] + (c2[k] - c1[k]) * t) for k in range(3))
            fill, stroke = "#%02x%02x%02x" % rgb, "#CFCBE6"
        bx = x0 if kind == "flow" else 10
        bwid = bw if kind == "flow" else W - 20
        parts.append(f'<rect x="{bx}" y="{y}" width="{bwid}" height="{h}" rx="9" fill="{fill}" '
                     f'stroke="{stroke}" stroke-width="1.2"/>')
        for j, ln in enumerate(lines):
            parts.append(f'<text x="{bx + 14}" y="{y + pad + 9 + j*lh}" font-size="12.5" fill="{INK}">{esc(ln)}</text>')
        y += h
        if kind == "flow" and i < n - 1:
            cx = x0 + bw / 2
            parts.append(f'<path d="M{cx} {y+3} L{cx} {y+gap-5}" stroke="{AMBER}" stroke-width="1.8"/>'
                         f'<path d="M{cx-4.5} {y+gap-9} L{cx} {y+gap-3} L{cx+4.5} {y+gap-9}" fill="none" '
                         f'stroke="{AMBER}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>')
        y += gap
    H = y - gap + 8
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="100%" role="img" '
           f'aria-label="{esc(title)}" style="font-family:Inter,system-ui,sans-serif">{"".join(parts)}</svg>')
    cap = f'<figcaption>{esc(title)}</figcaption>' if title else ""
    items = "".join(f'<li><span>{esc(s)}</span></li>' for s in steps)
    return f'<figure class="diagram {kind}">{cap}<div class="svgv">{svg}</div><ol class="flowh">{items}</ol></figure>'

FMT = HtmlFormatter(nowrap=True)
def code_html(lang, code):
    try: lexer = get_lexer_by_name(lang)
    except Exception: lexer = TextLexer()
    return f'<pre class="code"><span class="lang">{esc(lang)}</span><code>{highlight(code, lexer, FMT)}</code></pre>'

MD_EXT = ["tables", "sane_lists"]
def md(text):
    out = markdown.markdown(text, extensions=MD_EXT)
    return out.replace("<table>", '<div class="tbl"><table>').replace("</table>", "</table></div>")

CALLOUT_LABEL = {"key": "Key idea", "pitfall": "Pitfall", "tldr": "TL;DR"}

def render(body):
    """Render a chapter body: custom blocks + fenced code + markdown."""
    tokens, out_md, i = {}, [], 0
    lines = body.split("\n")
    def stash(h):
        k = f"\u0000BLOCK{len(tokens)}\u0000"
        tokens[k] = h
        return k
    while i < len(lines):
        ln = lines[i]
        m = re.match(r"^:::(\w+)\s*(.*)$", ln)
        f = re.match(r"^```(\w*)\s*$", ln)
        if m and m.group(1) != "":
            kind, title = m.group(1), m.group(2).strip()
            j = i + 1; inner = []
            while lines[j].strip() != ":::":
                inner.append(lines[j]); j += 1
            if kind in ("flow", "stack"):
                h = flow_svg(title, [s.strip() for s in inner if s.strip()], kind)
            else:
                h = (f'<aside class="callout {kind}"><div class="label">{CALLOUT_LABEL.get(kind, kind)}</div>'
                     f'{md(chr(10).join(inner))}</aside>')
            out_md.append("\n" + stash(h) + "\n"); i = j + 1; continue
        if f:
            lang = f.group(1) or "text"; j = i + 1; inner = []
            while not lines[j].startswith("```"):
                inner.append(lines[j]); j += 1
            out_md.append("\n" + stash(code_html(lang, "\n".join(inner))) + "\n"); i = j + 1; continue
        out_md.append(ln); i += 1
    h = md("\n".join(out_md))
    for k, v in tokens.items():
        h = h.replace(f"<p>{k}</p>", v).replace(k, v)
    return h

def slug(s): return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")

def load():
    book = {"front": [], "parts": [], "back": []}
    def chapters_of(text, part_no=None):
        chs = []
        for blk in re.split(r"^## ", text, flags=re.M)[1:]:
            head, _, body = blk.partition("\n")
            m = re.match(r"^(\d+\.\d+)\s+(.*)$", head.strip())
            num, title = (m.group(1), m.group(2)) if m else ("", head.strip())
            cid = ("ch-" + num.replace(".", "-")) if num else ("sec-" + slug(title))
            chs.append({"id": cid, "num": num, "title": title, "html": render(body.strip())})
        return chs
    for path in sorted(glob.glob(os.path.join(CONTENT, "p*.md"))):
        text = open(path, encoding="utf-8").read()
        name = os.path.basename(path)
        if name.startswith("p00"): book["front"] = chapters_of(text)
        elif name.startswith("p99"): book["back"] = chapters_of(text)
        else:
            first, _, rest = text.partition("\n")
            _, no, title, tag = [s.strip() for s in first.lstrip("# ").split("|")][0:1] + \
                                [s.strip() for s in first.split("|")]
            no = re.sub(r"\D", "", first.split("|")[0])
            book["parts"].append({"id": f"part-{no}", "no": no, "title": title, "tagline": tag,
                                  "chapters": chapters_of(rest)})
    return book

if __name__ == "__main__":
    b = load()
    print(len(b["parts"]), sum(len(p["chapters"]) for p in b["parts"]), [c["title"] for c in b["front"] + b["back"]])
