import os
from pygments.formatters import HtmlFormatter
from pygments.style import Style
from pygments.token import Keyword, Name, Comment, String, Number, Operator, Generic, Token
from parse import load, esc
from weasyprint import HTML

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT = os.path.join(ROOT, "out")
TITLE = "AI Engineering"
SUB = "From Tokens to Production"
TAG = "A practical handbook for backend engineers: LLMs, RAG, agents, evaluation, safety, LLMOps and fine-tuning"
AUTHOR = "Nitesh Kumar Sah"

class BookStyle(Style):
    background_color = "#F4F1E8"
    styles = {Token: "#23263A", Comment: "italic #8A8577", Keyword: "bold #3B3B98", Keyword.Type: "#3B3B98",
              Name.Function: "#23263A bold", Name.Class: "bold #23263A", Name.Decorator: "#A86F1C",
              Name.Attribute: "#3B3B98", Name.Tag: "#3B3B98", String: "#7A5A12", Number: "#A86F1C",
              Operator: "#555", Name.Builtin: "#3B3B98", Generic.Heading: "bold"}

def code_css():
    return HtmlFormatter(style=BookStyle).get_style_defs("pre.code")

def build_html(book):
    toc = []
    def toc_line(cid, num, title, cls="ch"):
        n = f'<span class="n">{esc(num)}</span>' if num else ""
        return f'<li class="{cls}"><a href="#{cid}">{n}<span class="t">{esc(title)}</span></a></li>'
    for c in book["front"]: toc.append(toc_line(c["id"], "", c["title"], "fm"))
    for p in book["parts"]:
        toc.append(f'<li class="pt"><a href="#{p["id"]}"><span class="n">{p["no"]}</span>'
                   f'<span class="t">{esc(p["title"])}</span></a></li>')
        for c in p["chapters"]: toc.append(toc_line(c["id"], c["num"], c["title"]))
    for c in book["back"]: toc.append(toc_line(c["id"], "", c["title"], "fm"))

    body = []
    body.append(f'''<section class="cover">
      <div class="brand">nk.books · AI Engineering Series</div>
      <div class="ctitle"><div class="k">THE ROADMAP, EXPANDED</div><h1 class="t1">{TITLE}</h1>
      <div class="rule"></div><div class="sub">{SUB}</div><p class="tag">{TAG}</p></div>
      <div class="parts">{"".join(f'<span>{p["no"]} · {esc(p["title"])}</span>' for p in book["parts"])}</div>
      <div class="author">{AUTHOR}</div></section>''')
    body.append(f'<section class="toc"><h1 class="toch">Contents</h1><ul>{"".join(toc)}</ul></section>')
    for c in book["front"] + []:
        body.append(f'<section class="chapter fm"><h2 id="{c["id"]}" class="cht">{esc(c["title"])}</h2>{c["html"]}</section>')
    for p in book["parts"]:
        items = "".join(f'<li><a href="#{c["id"]}"><span class="n">{c["num"]}</span>{esc(c["title"])}</a></li>'
                        for c in p["chapters"])
        body.append(f'''<section class="part"><div class="pno">PART {p["no"]}</div>
          <h1 id="{p["id"]}" class="ptitle">{esc(p["title"])}</h1><p class="ptag">{esc(p["tagline"])}</p>
          <ul class="plist">{items}</ul></section>''')
        for c in p["chapters"]:
            body.append(f'''<section class="chapter"><div class="chk">Part {p["no"]} · {esc(p["title"])}</div>
              <h2 id="{c["id"]}" class="cht"><span class="num">{c["num"]}</span>{esc(c["title"])}</h2>{c["html"]}</section>''')
    for c in book["back"]:
        body.append(f'<section class="chapter fm"><h2 id="{c["id"]}" class="cht">{esc(c["title"])}</h2>{c["html"]}</section>')
    css = open(os.path.join(ROOT, "build", "pdf.css")).read() + code_css()
    return f'<!DOCTYPE html><html><head><meta charset="utf-8"><title>{TITLE}: {SUB}</title>' \
           f'<meta name="author" content="{AUTHOR}"><style>{css}</style></head><body>{"".join(body)}</body></html>'

if __name__ == "__main__":
    book = load()
    h = build_html(book)
    open(os.path.join(OUT, "book.html"), "w").write(h)
    HTML(string=h, base_url=OUT).write_pdf(os.path.join(OUT, "AI Engineering - From Tokens to Production.pdf"))
    print("pdf ok")
