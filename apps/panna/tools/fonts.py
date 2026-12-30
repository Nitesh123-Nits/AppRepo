"""Rebuilds fonts/: small TrueType files used both on screen and inside the PDFs, so a page and its PDF break lines identically.
Sources: Liberation 2, Carlito and Noto Sans Devanagari (all OFL, renamed because the originals' names are reserved).
  python3 tools/fonts.py <liberation dir> <carlito dir> <noto-sans-devanagari woff dir> <out dir>"""
import sys
from fontTools import subset
from fontTools.ttLib import TTFont
lib, car, deva, out = sys.argv[1:]
WIDE = "U+20-7E,U+A0-24F,U+2BC,U+2C6-2DD,U+370-3FF,U+400-45F,U+490-491,U+1E00-1EFF,U+2010-2027,U+2030-203A,U+2044,U+2070-209F,U+20A0-20BF,U+2100-2126,U+2150-215E,U+2190-21FF,U+2200-22FF,U+2300-23FF,U+2500-25FF,U+2610-2612,U+2660-2666,U+2713,U+2717,U+FB01-FB02"
jobs = []
for fam, name in (("Sans", "LiberationSans"), ("Serif", "LiberationSerif"), ("Mono", "LiberationMono")):
    for st, f in (("", "Regular"), ("b", "Bold"), ("i", "Italic"), ("bi", "BoldItalic")): jobs.append((f"{lib}/{name}-{f}.ttf", f"Panna {fam}", f"{fam.lower()}{'-' + st if st else ''}", WIDE))
for st, f in (("", "Regular"), ("b", "Bold"), ("i", "Italic"), ("bi", "BoldItalic")): jobs.append((f"{car}/Carlito-{f}.ttf", "Panna Office", f"office{'-' + st if st else ''}", WIDE))
for st, w in (("", 400), ("b", 700)): jobs.append((f"{deva}/noto-sans-devanagari-devanagari-{w}-normal.woff2", "Panna Deva", f"deva{'-' + st if st else ''}", "U+20-7E,U+900-97F,U+200C-200D,U+20B9,U+25CC"))
for src, family, name, uni in jobs:
    o = subset.Options(); o.hinting = False; o.layout_features = ["*"] if family == "Panna Deva" else []; o.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]; o.notdef_outline = True; o.drop_tables += ["FFTM", "GDEF"] if family != "Panna Deva" else []
    font = TTFont(src); s = subset.Subsetter(o); s.populate(unicodes=subset.parse_unicodes(uni)); s.subset(font); font.flavor = None
    ps = family.replace(" ", "") + "-" + {"": "Regular", "b": "Bold", "i": "Italic", "bi": "BoldItalic"}[name.split("-")[1] if "-" in name else ""]
    for r in font["name"].names:
        if r.nameID in (1, 3, 4, 6): r.string = {1: family, 3: ps, 4: ps, 6: ps}[r.nameID]
    font.save(f"{out}/{name}.ttf")
