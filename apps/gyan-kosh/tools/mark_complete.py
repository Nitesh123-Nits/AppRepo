#!/usr/bin/env python3
"""Mark every catalogue entry that has a book file as complete (run after adding books)."""
import json, pathlib, re
root = pathlib.Path(__file__).resolve().parent.parent / "data"
p = root / "library.json"; s = p.read_text(encoding="utf-8")
for f in (root / "books").glob("*.json"):
    s = re.sub(r'(\{"id": "%s",[^\n]*?"status": )"preview"' % re.escape(f.stem), r'\1"complete"', s)
json.loads(s); p.write_text(s, encoding="utf-8")
print("complete:", s.count('"status": "complete"'))
