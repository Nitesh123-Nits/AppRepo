#!/usr/bin/env python3
"""Gyan Kosh content build + validation.

1. Adds Devanagari ("deva") to every verse from its IAST ("iast"), so the script text is never hand-typed.
2. Validates the content model: every book in the catalog marked complete has a file, every chapter has the
   required fields, and every cross-reference (concepts, explore, reading paths, next-reads) resolves.

Usage:  pip install indic_transliteration && python3 tools/build_content.py        (from apps/gyan-kosh)
        python3 tools/build_content.py --check   (validate only, fail if Devanagari is stale)
"""
import json, re, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent / "data"
CHECK = "--check" in sys.argv
REQUIRED_CH = ["id", "num", "original", "english", "intro", "events", "concepts", "message",
               "verses", "explanation", "lessons", "takeaways"]
REQUIRED_VERSE = ["ref", "iast", "translation", "explanation", "lesson"]
errors = []


MATRA = {"अ": "", "आ": "ा", "इ": "ि", "ई": "ी", "उ": "ु", "ऊ": "ू", "ऋ": "ृ", "ए": "े", "ऐ": "ै", "ओ": "ो", "औ": "ौ"}


def deva(iast):
    from indic_transliteration import sanscript
    # Vedic ḷ is the consonant ळ (as in agnimīḷe), not vocalic ऌ: protect it, then reattach its vowel.
    text = iast.replace("ṁ", "ṃ").replace("||", "॥").replace("|", "।").replace("ḷ", "\ue000")
    out = sanscript.transliterate(text, sanscript.IAST, sanscript.DEVANAGARI)
    out = re.sub("\ue000([अआइईउऊऋएऐओऔ])", lambda m: "ळ" + MATRA[m.group(1)], out)
    return out.replace("\ue000", "ळ्")


def load(p):
    return json.loads(p.read_text(encoding="utf-8"))


lib = load(ROOT / "library.json")
cats = {c["id"] for c in lib["categories"]}
catalog = {b["id"]: b for b in lib["books"]}
books, changed = {}, []

for b in lib["books"]:
    if b["category"] not in cats:
        errors.append(f"{b['id']}: unknown category {b['category']}")
    path = ROOT / "books" / f"{b['id']}.json"
    if b["status"] == "complete" and not path.exists():
        errors.append(f"{b['id']}: marked complete but {path.name} is missing")

for path in sorted((ROOT / "books").glob("*.json")):
    book = load(path)
    bid = book["id"]
    books[bid] = book
    if bid not in catalog:
        errors.append(f"{path.name}: not listed in library.json")
    ids = [c["id"] for c in book["chapters"]]
    if len(ids) != len(set(ids)):
        errors.append(f"{bid}: duplicate chapter ids")
    for k in ["intro", "concepts", "teachings", "practical", "summary"]:
        if k not in book:
            errors.append(f"{bid}: missing section '{k}'")
    if not 10 <= len(book.get("teachings", [])) <= 20:
        errors.append(f"{bid}: needs 10–20 teachings, has {len(book.get('teachings', []))}")
    verses = [book["invocation"]] if "invocation" in book else []
    for ch in book["chapters"]:
        for k in REQUIRED_CH:
            if k not in ch:
                errors.append(f"{bid} ch {ch.get('id')}: missing '{k}'")
        if not 3 <= len(ch.get("takeaways", [])) <= 5:
            errors.append(f"{bid} ch {ch['id']}: needs 3–5 takeaways")
        verses += ch.get("verses", [])
    refs = set()
    for v in verses:
        for k in REQUIRED_VERSE:
            if not v.get(k):
                errors.append(f"{bid} verse {v.get('ref')}: missing '{k}'")
        if v["ref"] in refs:
            errors.append(f"{bid}: duplicate verse ref {v['ref']}")
        refs.add(v["ref"])
        if v.get("orig"):  # verse in a non-Devanagari original script (e.g. Tamil): shown as written
            continue
        d = deva(v["iast"])
        if v.get("deva") != d:
            if CHECK:
                errors.append(f"{bid} {v['ref']}: Devanagari out of date (run without --check)")
            v["deva"] = d
            changed.append(bid)
    if bid in changed and not CHECK:
        path.write_text(json.dumps(book, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def chapter_exists(bid, cid, where):
    if bid not in catalog:
        errors.append(f"{where}: unknown book {bid}")
    elif bid in books and cid not in {c["id"] for c in books[bid]["chapters"]}:
        errors.append(f"{where}: {bid} has no chapter {cid}")
    elif bid not in books and catalog[bid]["status"] == "complete":
        errors.append(f"{where}: {bid} missing")


concepts = load(ROOT / "concepts.json")
cids = {c["id"] for c in concepts["concepts"]}
for c in concepts["concepts"]:
    for bid, cid, _ in c["refs"]:
        chapter_exists(bid, cid, f"concept {c['id']}")
for bid, book in books.items():
    for cid in book["concepts"]:
        if cid not in cids:
            errors.append(f"{bid}: unknown concept {cid}")
    for n in book["summary"].get("next", []):
        if n not in catalog:
            errors.append(f"{bid}: next-read {n} unknown")
for q in load(ROOT / "explore.json")["questions"]:
    for s in q["scripture"]:
        chapter_exists(s["ref"][0], s["ref"][1], f"explore {q['id']}")
    for cid in q["concepts"]:
        if cid not in cids:
            errors.append(f"explore {q['id']}: unknown concept {cid}")
for p in lib["paths"]:
    for bid, cid in p["steps"]:
        chapter_exists(bid, cid, f"path {p['id']}")

nverses = sum(len(c["verses"]) for b in books.values() for c in b["chapters"])
print(f"{len(catalog)} catalogue entries · {len(books)} complete books · "
      f"{sum(len(b['chapters']) for b in books.values())} chapters · {nverses} verses · {len(cids)} concepts")
if changed and not CHECK:
    print("Devanagari updated in:", ", ".join(sorted(set(changed))))
if errors:
    print("\n".join("ERROR " + e for e in errors))
    sys.exit(1)
print("Content OK")
