#!/usr/bin/env python3
"""Gyan Kosh content validation.

Checks the content model: every catalogue entry has a complete book file; every book has its introduction,
chapters (with all summary fields), concepts, 10–20 teachings, practical wisdom and summary; and every
cross-reference (concepts, Explore, reading paths, next-reads) resolves. Books are summaries only — no verses.

Usage:  python3 tools/build_content.py          (from apps/gyan-kosh; --check is accepted for CI)
"""
import json, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent / "data"
REQUIRED_CH = ["id", "num", "original", "english", "intro", "events", "concepts", "message", "explanation", "lessons", "takeaways"]
errors = []
load = lambda p: json.loads(p.read_text(encoding="utf-8"))

lib = load(ROOT / "library.json")
cats = {c["id"] for c in lib["categories"]}
catalog = {b["id"]: b for b in lib["books"]}
books = {}

for b in lib["books"]:
    if b["category"] not in cats:
        errors.append(f"{b['id']}: unknown category {b['category']}")
    if not (ROOT / "books" / f"{b['id']}.json").exists():
        errors.append(f"{b['id']}: book file missing")

for path in sorted((ROOT / "books").glob("*.json")):
    book = load(path); bid = book["id"]; books[bid] = book
    if bid not in catalog:
        errors.append(f"{path.name}: not listed in library.json")
    if "invocation" in book or any("verses" in c for c in book["chapters"]):
        errors.append(f"{bid}: contains verses — books are summaries only")
    ids = [c["id"] for c in book["chapters"]]
    if len(ids) != len(set(ids)):
        errors.append(f"{bid}: duplicate chapter ids")
    for k in ["intro", "concepts", "teachings", "practical", "summary"]:
        if k not in book:
            errors.append(f"{bid}: missing section '{k}'")
    if not 10 <= len(book.get("teachings", [])) <= 20:
        errors.append(f"{bid}: needs 10–20 teachings, has {len(book.get('teachings', []))}")
    for ch in book["chapters"]:
        for k in REQUIRED_CH:
            if not ch.get(k):
                errors.append(f"{bid} ch {ch.get('id')}: missing '{k}'")
        if not 3 <= len(ch.get("takeaways", [])) <= 5:
            errors.append(f"{bid} ch {ch['id']}: needs 3–5 takeaways")


def chapter_exists(bid, cid, where):
    if bid not in books:
        errors.append(f"{where}: unknown book {bid}")
    elif cid not in {c["id"] for c in books[bid]["chapters"]}:
        errors.append(f"{where}: {bid} has no chapter {cid}")


concepts = load(ROOT / "concepts.json")
cids = {c["id"] for c in concepts["concepts"]}
for c in concepts["concepts"]:
    for bid, cid, _ in c["refs"]:
        chapter_exists(bid, cid, f"concept {c['id']}")
for bid, book in books.items():
    errors += [f"{bid}: unknown concept {c}" for c in book["concepts"] if c not in cids]
    errors += [f"{bid}: next-read {n} unknown" for n in book["summary"].get("next", []) if n not in catalog]
for q in load(ROOT / "explore.json")["questions"]:
    for s in q["scripture"]:
        chapter_exists(s["ref"][0], s["ref"][1], f"explore {q['id']}")
    errors += [f"explore {q['id']}: unknown concept {c}" for c in q["concepts"] if c not in cids]
for p in lib["paths"]:
    for bid, cid in p["steps"]:
        chapter_exists(bid, cid, f"path {p['id']}")

print(f"{len(catalog)} scriptures · {len(books)} books · {sum(len(b['chapters']) for b in books.values())} chapters · "
      f"{sum(len(b['teachings']) for b in books.values())} teachings · {len(cids)} concepts")
if errors:
    print("\n".join("ERROR " + e for e in errors)); sys.exit(1)
print("Content OK")
