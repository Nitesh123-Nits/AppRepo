#!/usr/bin/env python3
"""Merge extra sections into existing question blocks of the content files.

Usage: python3 add-sections.py <additions.md> [content dir]

The additions file holds blocks like:

    === question-id
    ### Explanation
    ...
    ### How to say it in the interview
    ...

Sections named "Explanation", "Example" or "Real-world example" are inserted right after the question's
"### Quick" section (in that order); every other section is inserted before "### Key points" (or at the
end of the question if it has none). A section whose heading already exists in the question is replaced,
so re-running the script is safe.
"""
import re
import sys
from pathlib import Path

AFTER_QUICK = ["Explanation", "Example", "Real-world example", "Example answer"]


def parse_additions(text):
    blocks = {}
    for chunk in re.split(r"^=== ", text, flags=re.M)[1:]:
        qid, _, body = chunk.partition("\n")
        sections = []
        for part in re.split(r"^### ", body, flags=re.M)[1:]:
            title, _, content = part.partition("\n")
            sections.append((title.strip(), content.strip("\n")))
        blocks[qid.strip()] = sections
    return blocks


def split_question(block):
    """Return (head, [(title, body)]) for a '## ' question block (without the leading '## ')."""
    parts = re.split(r"^### ", block, flags=re.M)
    head = parts[0]
    sections = []
    for p in parts[1:]:
        title, _, body = p.partition("\n")
        sections.append([title.strip(), body])
    return head, sections


def join_question(head, sections):
    out = head
    for title, body in sections:
        body = body.rstrip("\n") + "\n\n"
        out += f"### {title}\n{body}"
    return out


def merge(sections, additions):
    titles = [s[0] for s in sections]
    for title, content in additions:
        body = content + "\n"
        if title in titles:
            sections[titles.index(title)][1] = body
            continue
        if title in AFTER_QUICK:
            anchor = titles.index("Quick") + 1 if "Quick" in titles else 0
            # keep the configured order among inserted sections
            while anchor < len(titles) and titles[anchor] in AFTER_QUICK and AFTER_QUICK.index(titles[anchor]) < AFTER_QUICK.index(title):
                anchor += 1
        else:
            anchor = titles.index("Key points") if "Key points" in titles else len(titles)
        sections.insert(anchor, [title, body])
        titles.insert(anchor, title)
    return sections


def main():
    additions = parse_additions(Path(sys.argv[1]).read_text())
    root = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).parent / "content"
    seen = set()
    for f in sorted(root.rglob("*.md")):
        text = f.read_text()
        pieces = re.split(r"^## (?!#)", text, flags=re.M)
        changed = False
        for i in range(1, len(pieces)):
            m = re.search(r"^id: (\S+)", pieces[i], flags=re.M)
            if not m or m.group(1) not in additions:
                continue
            head, sections = split_question(pieces[i])
            pieces[i] = join_question(head, merge(sections, additions[m.group(1)]))
            seen.add(m.group(1))
            changed = True
        if changed:
            out = pieces[0] + "".join("## " + p for p in pieces[1:])
            f.write_text(out.rstrip("\n") + "\n")
    missing = sorted(set(additions) - seen)
    if missing:
        sys.exit("unknown ids: " + ", ".join(missing))
    print(f"merged sections into {len(seen)} questions")


if __name__ == "__main__":
    main()
