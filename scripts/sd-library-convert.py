#!/usr/bin/env python3
"""
Convert System Design Library PDFs into app-native, reflowable chapters.

  pip install pymupdf pymupdf4llm wordninja pillow
  python3 scripts/sd-library-convert.py                 # all books
  python3 scripts/sd-library-convert.py dsa-patterns    # one book

Input : apps/sd-library/books/<id>.pdf (+ books/covers/<id>.jpg)
Output: apps/sd-library/content/<id>/book.json, c001.md, c002.md ..., img/*.webp

Pipeline per book
  1. pymupdf4llm (layout model) -> Markdown per page, headers/footers dropped,
     vector diagrams rasterised to images.
  2. Clean-up: letter-spaced labels ("C H A P T E R 0 5" -> "CHAPTER 05"),
     stray page numbers, <mark> tags, tables/code blocks split across pages.
  3. Split into chapters from the PDF outline (bookmarks).
"""
import json, os, re, shutil, sys, glob
import pymupdf, pymupdf4llm, wordninja
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'apps', 'sd-library')
BOOKS = ['masterbook', 'playbook', 'a-vs-b', 'architecture', 'papers', 'database-notes',
         'java-interview-notes', 'java-cheatsheet', 'dsa-patterns', 'ai-glossary', 'behavioral']
SKIP_TITLES = re.compile(r'^(contents|table of contents|cover)$', re.I)


# ---------------------------------------------------------------- text clean-up
LETTER_RUN = re.compile(r'(?<![\w`])((?:[A-Za-z0-9&]{1,2} ){3,}[A-Za-z0-9&]{1,2})(?![\w`])')

def _fix_run(m):
    raw = m.group(1)
    toks = raw.split(' ')
    # Ordinary prose also has short words ("a to be in"): only rewrite runs that are mostly single letters
    if sum(len(t) == 1 for t in toks) < 0.6 * len(toks):
        return raw
    joined = ''.join(toks)
    upper = joined.isupper() or joined.replace('&', '').isdigit()
    words = []
    for part in re.findall(r'[A-Za-z]+|\d+|&', joined):
        words += wordninja.split(part) if part.isalpha() and len(part) > 3 else [part]
    out = ' '.join(words)
    return out.upper() if upper else out

def clean_line(s):
    s = re.sub(r'</?mark>', '', s)
    s = LETTER_RUN.sub(_fix_run, s)
    if re.search(r'\d - [A-Z]', s):                          # "30 - SECOND" -> "30-SECOND"
        s = re.sub(r'(\w) - (?=\w)', r'\1-', s)
    s = s.replace('‐', '-').replace('ˮ', '"').replace('­', '')
    return s

def clean_title(t):
    t = re.sub(r'\s+', ' ', t).strip()
    if ' ' not in t and len(t) > 14:                        # "FundamentalApplicationArchitectures"
        t = re.sub(r'(?<=[a-z])(?=[A-Z])', ' ', t)
    t = re.sub(r'(?<=[a-z]{3})(?=[A-Z][a-z]{3})', ' ', t)  # "DatabaseInterview Notes" (keeps GraphQL, gRPC)
    t = re.sub(r'&(?=\w)', '& ', t)
    t = re.sub(r'^(\d+)\s{2,}', r'\1 ', t)
    return t.strip(' :')


# ---------------------------------------------------------------- markdown merging
FENCE = '```'
SEP_ROW = re.compile(r'^\|(\s*:?-{3,}:?\s*\|)+\s*$')

def split_row(line):
    line = line.strip()
    line = line[1:] if line.startswith('|') else line
    line = line[:-1] if line.endswith('|') else line
    return [c.strip() for c in line.split('|')]

def merge_markdown(md):
    lines = md.split('\n')
    out = []
    i = 0
    while i < len(lines):
        ln = lines[i]
        # code fence closed then immediately reopened (page break inside code) -> join
        if ln.strip() == FENCE and out and out[-1].strip() == FENCE:
            j = len(out) - 1
            # previous fence must be a closing one: count fences so far
            if sum(1 for x in out if x.strip().startswith(FENCE)) % 2 == 0:
                out.pop()
                while out and not out[-1].strip():
                    out.pop()
                i += 1
                continue
        out.append(ln)
        i += 1
    lines, out = out, []
    # tables: drop repeated header after page break, fold continuation rows
    i = 0
    while i < len(lines):
        ln = lines[i]
        if ln.startswith('|') and i + 1 < len(lines) and SEP_ROW.match(lines[i + 1] or ''):
            # find previous table header in out (skipping blank lines)
            k = len(out) - 1
            while k >= 0 and not out[k].strip():
                k -= 1
            if k >= 0 and out[k].startswith('|'):
                h = k
                while h > 0 and out[h - 1].startswith('|'):
                    h -= 1
                if out[h].strip() == ln.strip():
                    del out[k + 1:]
                    i += 2
                    continue
        if ln.startswith('|') and not SEP_ROW.match(ln) and out and out[-1].startswith('|') and not SEP_ROW.match(out[-1]):
            cells, prev = split_row(ln), split_row(out[-1])
            if cells and not cells[0] and len(cells) == len(prev):
                merged = [(p + ' ' + c).strip() if c else p for p, c in zip(prev, cells)]
                out[-1] = '|' + '|'.join(merged) + '|'
                i += 1
                continue
        out.append(ln)
        i += 1
    md = fix_emphasis(normalize_tables('\n'.join(out)))
    md = re.sub(r'<br>', ' ', md)
    md = re.sub(r'\n{3,}', '\n\n', md)
    return md.strip() + '\n'

def normalize_tables(md):
    """Make every pipe table valid Markdown.

    The layout model sometimes emits stray '|' inside a cell, so rows end up with more cells than the
    header/separator, and a markdown parser then rejects the whole table (it shows as raw text).
    The separator row decides the column count: extra cells are folded into the last column, short
    rows are padded, and wrapped continuation rows (first cell empty) are merged into the row above.
    Tables with no separator row get one. Idempotent: safe to run on already-converted chapters.
    """
    lines = md.split('\n')
    out, i = [], 0
    while i < len(lines):
        if not lines[i].lstrip().startswith('|'):
            out.append(lines[i]); i += 1; continue
        block = []
        while i < len(lines) and lines[i].lstrip().startswith('|'):
            block.append(lines[i].strip()); i += 1
        sep_idx = next((k for k, l in enumerate(block) if SEP_ROW.match(l)), None)
        rows = [split_row(l) for k, l in enumerate(block) if k != sep_idx]
        if not rows:
            continue
        if sep_idx is not None:
            n = len(split_row(block[sep_idx]))
        else:
            from collections import Counter
            n = Counter(len(r) for r in rows).most_common(1)[0][0]
        n = max(n, 1)
        fixed = []
        for r in rows:
            if len(r) > n:
                r = r[:n - 1] + [' '.join(c for c in r[n - 1:] if c)]
            r = r + [''] * (n - len(r))
            if fixed and not r[0] and any(r[1:]):       # wrapped continuation of the previous row
                fixed[-1] = [(a + ' ' + b).strip() if b else a for a, b in zip(fixed[-1], r)]
            elif any(r):
                fixed.append(r)
        if not fixed:
            continue
        cell = lambda c: c.replace('|', '/')
        out.append('| ' + ' | '.join(map(cell, fixed[0])) + ' |')
        out.append('|' + '---|' * n)
        out += ['| ' + ' | '.join(map(cell, r)) + ' |' for r in fixed[1:]]
    return '\n'.join(out)


def _fix_bold_line(line):
    # pair ** markers left to right; a closing marker glued to a word gets a space after it
    idx = [m.start() for m in re.finditer(r'\*\*', line)]
    if len(idx) < 2:
        return line
    out, last = [], 0
    for k in range(1, len(idx), 2):
        close = idx[k] + 2
        out.append(line[last:close])
        if close < len(line) and re.match(r'[A-Za-z0-9(]', line[close]):
            out.append(' ')
        last = close
    out.append(line[last:])
    return ''.join(out)


def fix_emphasis(md):
    """'**Q: Why?**Do this' -> '**Q: Why?** Do this' (a closing ** glued to a word isn't parsed as bold). Skips code."""
    parts = re.split(r'(```[\s\S]*?```)', md)
    for k in range(0, len(parts), 2):
        lines = parts[k].split('\n')
        for n, ln in enumerate(lines):
            seg = re.split(r'(`[^`\n]*`)', ln)
            if len(seg) == 1:
                lines[n] = _fix_bold_line(ln)
        parts[k] = '\n'.join(lines)
    return ''.join(parts)


PAGE_NUM = re.compile(r'^\s*\**\s*\d{1,4}\s*\**\s*$')

def clean_page(text):
    lines = [clean_line(l.rstrip()) for l in text.split('\n')]
    # strip page numbers at the very top/bottom of a page
    def trim(seq):
        while seq and (not seq[0].strip() or PAGE_NUM.match(seq[0])):
            seq.pop(0)
        return seq
    lines = trim(lines)
    lines.reverse(); lines = trim(lines); lines.reverse()
    return '\n'.join(lines)


# ---------------------------------------------------------------- chapters
def chapter_starts(doc):
    toc = [(lvl, clean_title(t), p) for lvl, t, p in doc.get_toc() if p > 0]
    n = len(doc)
    l1 = [t for t in toc if t[0] == 1]
    l2 = [t for t in toc if t[0] == 2]
    # Split at level 2 only when level-1 entries are big containers ("Part I") and level 2 are real chapters
    use_level = 2 if l1 and l2 and n / len(l1) > 6 and n / len(l2) >= 2.5 else 1
    starts, part = [], None
    for lvl, title, page in toc:
        if lvl == 1:
            part = title
        if lvl > use_level or SKIP_TITLES.match(title):
            continue
        group = part if (use_level == 2 and lvl == 2) else None
        if starts and starts[-1]['page'] == page:          # several entries on one page -> one chapter
            if lvl == use_level and starts[-1]['level'] < lvl:
                starts[-1].update(title=title, level=lvl, part=group)
            continue
        starts.append({'title': title, 'page': page, 'level': lvl, 'part': group})
    return starts


def convert(book_id):
    pdf = os.path.join(ROOT, 'books', book_id + '.pdf')
    out = os.path.join(ROOT, 'content', book_id)
    shutil.rmtree(out, ignore_errors=True)
    tmp_img = os.path.join(out, '_raw')
    os.makedirs(tmp_img)
    os.makedirs(os.path.join(out, 'img'))
    doc = pymupdf.open(pdf)
    print(f'[{book_id}] {len(doc)} pages', flush=True)

    pages = pymupdf4llm.to_markdown(doc, page_chunks=True, header=False, footer=False, use_ocr=False,
                                    write_images=True, image_path=tmp_img, image_format='png', dpi=150,
                                    show_progress=False)
    page_md = [clean_page(p['text']) for p in pages]

    # images -> webp, drop tiny decorations, rewrite paths
    rename = {}
    for f in sorted(glob.glob(os.path.join(tmp_img, '*.png'))):
        im = Image.open(f)
        name = os.path.basename(f)
        if im.width < 60 or im.height < 40:
            rename[name] = None
            continue
        if im.width > 1400:
            im = im.resize((1400, round(im.height * 1400 / im.width)), Image.LANCZOS)
        new = re.sub(r'^.*?-(\d+)-(\d+)\.png$', r'p\1-\2.webp', name)
        im.convert('RGB').save(os.path.join(out, 'img', new), 'WEBP', quality=82, method=5)
        rename[name] = new
    shutil.rmtree(tmp_img)

    def fix_imgs(md):
        def rep(m):
            base = os.path.basename(m.group(1))
            new = rename.get(base)
            return f'![]({"img/" + new})' if new else ''
        return re.sub(r'!\[[^\]]*\]\(([^)]+)\)', rep, md)

    page_md = [fix_imgs(m) for m in page_md]

    starts = chapter_starts(doc)
    if not starts or starts[0]['page'] > 2:
        starts.insert(0, {'title': 'Introduction', 'page': 2 if len(doc) > 1 else 1, 'level': 1, 'part': None})
    chapters = []
    for idx, ch in enumerate(starts):
        first = ch['page'] - 1
        last = (starts[idx + 1]['page'] - 1) if idx + 1 < len(starts) else len(doc)
        if idx == 0:
            first = max(first, 1)                          # page 1 is the cover (shown as an image)
        body = merge_markdown('\n\n'.join(page_md[first:last]))
        text = re.sub(r'[#*`|>\-\[\]()!_]', ' ', body)
        words = len(text.split())
        if words < 25 and '![](' not in body:
            continue                                         # empty divider / blank page
        fname = f'c{len(chapters) + 1:03d}.md'
        open(os.path.join(out, fname), 'w').write(body)
        chapters.append({'t': ch['title'], 'f': fname, 'part': ch['part'], 'w': words, 'p': ch['page'],
                         'img': re.findall(r'\]\((img/[^)]+)\)', body)})
    meta = {'id': book_id, 'pages': len(doc), 'chapters': chapters}
    json.dump(meta, open(os.path.join(out, 'book.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    total_img = len(os.listdir(os.path.join(out, 'img')))
    print(f'[{book_id}] {len(chapters)} chapters, {sum(c["w"] for c in chapters)} words, {total_img} images', flush=True)


def fix_existing(book_id):
    """Re-run only the text clean-up (tables) on already-converted chapters; no PDF re-conversion."""
    folder = os.path.join(ROOT, 'content', book_id)
    changed = 0
    for f in sorted(glob.glob(os.path.join(folder, 'c*.md'))):
        old = open(f).read()
        new = re.sub(r'\n{3,}', '\n\n', fix_emphasis(normalize_tables(old))).strip() + '\n'
        if new != old:
            open(f, 'w').write(new); changed += 1
    print(f'[{book_id}] tables normalised in {changed} chapter(s)')


if __name__ == '__main__':
    args = sys.argv[1:]
    if args and args[0] == '--fix-only':
        for b in (args[1:] or BOOKS):
            fix_existing(b)
    else:
        for b in (args or BOOKS):
            convert(b)
