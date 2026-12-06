#!/usr/bin/env python3
"""Compile compact .gk scripture sources (apps/gyan-kosh/content/*.gk) into data/books/<id>.json.

The .gk format keeps long-form content readable and diff-friendly. One directive per line:

  @id / @title / @sanskrit / @subtitle / @category / @division / @structure / @numbering / @source
  I what|composition|background|importance|message|approach: <text>        (Section 1)
  @part <title>                       following chapters belong to this part (section/parva/kanda)
  ## id ~ num ~ original title ~ English title ~ size
  i <intro>   e a ; b ; c (events)   c a ; b (concepts)   m <central message>
  v ref ~ IAST ~ translation ~ explanation ~ lesson [~ significance]      Sanskrit verse (Devanagari generated)
  o ref ~ original script ~ lang ~ transliteration ~ translation ~ explanation ~ lesson [~ significance]
                                      verse in another script (Tamil, etc.)
  x <explanation>   l a ; b (modern lessons)   t a ; b ; c (takeaways)
  K concept-id, concept-id            T principle ~ ref ~ simple ~ example ~ apply
  P key ~ text  (keys: mind fear anger attachment purpose discipline success relationships awareness death)
  SP a ; b (summary points)   SM <message>   SL five lessons   SG practical guide   SN next-id, next-id
Lines starting with # (but not ##) are comments. A verse with a significance is marked key.
"""
import json, pathlib, sys

HERE = pathlib.Path(__file__).resolve().parent.parent
SRC, OUT = HERE / "content", HERE / "data" / "books"
DEFAULT_SOURCE = "Sanskrit: traditional text (public domain). Summaries, translations and explanations are original to Gyan Kosh."
lst = lambda s: [x.strip() for x in s.split(" ; ") if x.strip()]
fields = lambda s: [x.strip() for x in s.split(" ~ ")]


def compile_file(path):
    b = {"intro": {}, "chapters": [], "concepts": [], "teachings": [], "practical": {}, "summary": {}, "status": "complete"}
    parts, part, ch = [], None, None
    for n, raw in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        line = raw.strip()
        if not line or (line.startswith("#") and not line.startswith("##")):
            continue
        try:
            if line.startswith("@part "):
                part = {"title": line[6:].strip(), "chapters": []}; parts.append(part)
            elif line.startswith("@"):
                k, _, v = line[1:].partition(" "); b[k] = v.strip()
            elif line.startswith("## "):
                f = fields(line[3:])
                ch = {"id": f[0], "num": f[1], "original": f[2], "english": f[3], "size": f[4] if len(f) > 4 else "",
                      "verses": []}
                b["chapters"].append(ch)
                if part: part["chapters"].append(ch["id"])
            else:
                tag, _, v = line.partition(" ")
                v = v.strip()
                if tag == "I":
                    k, _, t = v.partition(":"); b["intro"][k.strip()] = t.strip()
                elif tag == "i": ch["intro"] = v
                elif tag == "e": ch["events"] = lst(v)
                elif tag == "c": ch["concepts"] = lst(v)
                elif tag == "m": ch["message"] = v
                elif tag == "x": ch["explanation"] = v
                elif tag == "l": ch["lessons"] = lst(v)
                elif tag == "t": ch["takeaways"] = lst(v)
                elif tag == "v":
                    f = fields(v)
                    verse = dict(zip(["ref", "iast", "translation", "explanation", "lesson"], f[:5]))
                    if len(f) > 5: verse.update(key=True, significance=f[5])
                    ch["verses"].append(verse)
                elif tag == "o":
                    f = fields(v)
                    verse = dict(zip(["ref", "orig", "lang", "iast", "translation", "explanation", "lesson"], f[:7]))
                    if len(f) > 7: verse.update(key=True, significance=f[7])
                    ch["verses"].append(verse)
                elif tag == "K": b["concepts"] = [x.strip() for x in v.split(",") if x.strip()]
                elif tag == "T":
                    f = fields(v); b["teachings"].append(dict(zip(["principle", "ref", "simple", "example", "apply"], f)))
                elif tag == "P":
                    k, t = fields(v); b["practical"][k] = t
                elif tag == "SP": b["summary"]["points"] = lst(v)
                elif tag == "SM": b["summary"]["message"] = v
                elif tag == "SL": b["summary"]["lessons"] = lst(v)
                elif tag == "SG": b["summary"]["guide"] = lst(v)
                elif tag == "SN": b["summary"]["next"] = [x.strip() for x in v.split(",") if x.strip()]
                else: raise ValueError(f"unknown tag {tag!r}")
        except Exception as e:
            sys.exit(f"{path.name}:{n}: {e}\n  {raw[:120]}")
    b.setdefault("source", DEFAULT_SOURCE)
    b.setdefault("division", "Chapter")
    if parts: b["parts"] = parts
    order = ["id", "title", "sanskrit", "subtitle", "category", "status", "division", "structure", "numbering", "source",
             "parts", "intro", "chapters", "concepts", "teachings", "practical", "summary"]
    return {k: b[k] for k in order if k in b} | {k: v for k, v in b.items() if k not in order}


if __name__ == "__main__":
    files = sorted(SRC.glob("*.gk")) if len(sys.argv) < 2 else [SRC / f"{a}.gk" for a in sys.argv[1:]]
    for f in files:
        book = compile_file(f)
        out = OUT / f"{book['id']}.json"
        old = json.loads(out.read_text()) if out.exists() else {}
        # keep previously generated Devanagari so build_content --check stays stable
        for ch in book["chapters"]:
            for v in ch["verses"]:
                for och in old.get("chapters", []):
                    for ov in och.get("verses", []):
                        if ov.get("ref") == v["ref"] and ov.get("iast") == v.get("iast") and "deva" in ov: v["deva"] = ov["deva"]
        out.write_text(json.dumps(book, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        print(f"compiled {f.name} → {out.name}: {len(book['chapters'])} chapters, {sum(len(c['verses']) for c in book['chapters'])} verses")
