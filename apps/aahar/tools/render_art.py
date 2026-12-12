#!/usr/bin/env python3
"""Draws an original top-down illustration for every recipe from its ingredient list.
Usage: python3 apps/aahar/tools/render_art.py   (needs cairocffi, Pillow and node)"""
import json, math, random, subprocess, zlib
from pathlib import Path
import cairocffi as cairo
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
W, H = 640, 480
TAU = 2 * math.pi
data = json.loads(subprocess.check_output(["node", str(ROOT / "tools/export.js")]))
ING = data["ing"]

def rgb(h): return tuple(int(h[i:i+2], 16) / 255 for i in (1, 3, 5))
def shade(c, k):
    c = rgb(c) if isinstance(c, str) else c
    return tuple(min(1, v * k) if k <= 1 else v + (1 - v) * (k - 1) for v in c)

def circle(cr, x, y, r, col, a=1):
    cr.arc(x, y, r, 0, TAU); cr.set_source_rgba(*shade(col, 1), a); cr.fill()

def sphere(cr, x, y, r, col, gloss=1.25):
    g = cairo.RadialGradient(x - r*.35, y - r*.4, r*.1, x, y, r)
    g.add_color_stop_rgb(0, *shade(col, gloss)); g.add_color_stop_rgb(.7, *shade(col, 1)); g.add_color_stop_rgb(1, *shade(col, .72))
    cr.arc(x, y, r, 0, TAU); cr.set_source(g); cr.fill()

def shadow(cr, x, y, r, strength=.05, spread=16, dy=10):
    for i in range(spread, 0, -2):
        circle(cr, x, y + dy, r + i, (0, 0, 0), strength * (1 - i / spread) + .008)

def ellipse(cr, x, y, rx, ry, ang, col, a=1):
    cr.save(); cr.translate(x, y); cr.rotate(ang); cr.scale(rx, ry); cr.arc(0, 0, 1, 0, TAU); cr.restore()
    cr.set_source_rgba(*shade(col, 1), a); cr.fill()

def rrect(cr, x, y, w, h, r):
    cr.new_sub_path()
    for cx, cy, a in ((x+w-r, y+r, -90), (x+w-r, y+h-r, 0), (x+r, y+h-r, 90), (x+r, y+r, 180)):
        cr.arc(cx, cy, r, math.radians(a), math.radians(a+90))
    cr.close_path()

# ---------------- ingredient pieces ----------------
def piece(cr, rnd, kind, col, x, y, s):
    a = rnd.random() * TAU
    ellipse(cr, x + 2*s, y + 4*s, 13*s, 11*s, a, (0, 0, 0), .12)
    if kind in ("cubes",):
        cr.save(); cr.translate(x, y); cr.rotate(a)
        rrect(cr, -13*s, -13*s, 26*s, 26*s, 5*s); cr.set_source_rgb(*shade(col, .86)); cr.fill()
        rrect(cr, -12*s, -13*s, 22*s, 22*s, 4*s); cr.set_source_rgb(*shade(col, 1.06)); cr.fill()
        if rnd.random() < .7: ellipse(cr, rnd.uniform(-5, 5)*s, rnd.uniform(-5, 5)*s, 6*s, 4*s, a, "#c9761f", .45)
        cr.restore()
    elif kind in ("meat", "chunk"):
        cr.save(); cr.translate(x, y); cr.rotate(a)
        pts = [(math.cos(i*TAU/7)*rnd.uniform(11, 19)*s, math.sin(i*TAU/7)*rnd.uniform(9, 15)*s) for i in range(7)]
        cr.move_to(*pts[0])
        for i in range(1, 8):
            p, q = pts[i-1], pts[i % 7]; mx, my = (p[0]+q[0])/2*1.18, (p[1]+q[1])/2*1.18
            cr.curve_to(mx, my, mx, my, q[0], q[1])
        g = cairo.LinearGradient(0, -15*s, 0, 15*s); g.add_color_stop_rgb(0, *shade(col, 1.18)); g.add_color_stop_rgb(1, *shade(col, .7))
        cr.set_source(g); cr.fill()
        for _ in range(2):
            cr.move_to(rnd.uniform(-10, 0)*s, rnd.uniform(-7, 7)*s); cr.rel_line_to(rnd.uniform(8, 14)*s, rnd.uniform(-4, 4)*s)
            cr.set_source_rgba(.25, .1, .03, .35); cr.set_line_width(2.2*s); cr.stroke()
        cr.restore()
    elif kind == "fish":
        cr.save(); cr.translate(x, y); cr.rotate(a)
        ellipse(cr, 0, 0, 34*s, 18*s, 0, shade(col, .8)); ellipse(cr, -1*s, -2*s, 31*s, 15*s, 0, shade(col, 1.08))
        cr.set_source_rgba(1, 1, 1, .45); cr.set_line_width(2*s)
        for i in (-14, 0, 14): cr.arc(i*s - 8*s, 0, 14*s, -.8, .8); cr.stroke()
        cr.restore()
    elif kind == "prawn":
        cr.set_line_cap(cairo.LINE_CAP_ROUND)
        for i in range(7):
            t = a + i*.55; sphere(cr, x + math.cos(t)*13*s, y + math.sin(t)*13*s, (9 - i)*s + 2*s, col)
    elif kind == "egg":
        ellipse(cr, x, y, 25*s, 20*s, a, "#fffdf6"); ellipse(cr, x+1, y+2, 24*s, 19*s, a, "#e9e2cd", .4)
        sphere(cr, x, y, 11*s, "#ffb81c", 1.4)
    elif kind == "omelette":
        ellipse(cr, x, y, 30*s, 22*s, a, "#f4cf55"); ellipse(cr, x - 4*s, y - 3*s, 18*s, 12*s, a, "#fde58a")
    elif kind == "leaf":
        cr.save(); cr.translate(x, y); cr.rotate(a); L = rnd.uniform(18, 27)*s
        cr.move_to(-L, 0); cr.curve_to(-L*.4, -L*.85, L*.5, -L*.7, L, 0); cr.curve_to(L*.5, L*.7, -L*.4, L*.85, -L, 0)
        cr.set_source_rgb(*shade(col, rnd.uniform(.8, 1.2))); cr.fill()
        cr.move_to(-L*.9, 0); cr.line_to(L*.7, 0); cr.set_source_rgba(1, 1, 1, .35); cr.set_line_width(1.6*s); cr.stroke(); cr.restore()
    elif kind == "herb":
        for _ in range(4):
            ellipse(cr, x + rnd.uniform(-8, 8)*s, y + rnd.uniform(-8, 8)*s, 6*s, 3.4*s, rnd.random()*TAU, shade(col, rnd.uniform(.85, 1.15)))
    elif kind == "slice":
        r = 19*s; circle(cr, x, y, r, shade(col, .78)); circle(cr, x, y, r*.82, shade(col, 1.25))
        for i in range(6): ellipse(cr, x + math.cos(a+i*TAU/6)*r*.42, y + math.sin(a+i*TAU/6)*r*.42, 3*s, 1.8*s, a+i, "#fff6c8", .9)
    elif kind == "coin":
        r = 14*s; circle(cr, x+1, y+2, r, shade(col, .65)); sphere(cr, x, y, r, col, 1.2)
        cr.arc(x, y, r*.55, 0, TAU); cr.set_source_rgba(1, 1, 1, .35); cr.set_line_width(1.5*s); cr.stroke()
    elif kind == "rings":
        cr.set_line_width(3.2*s); cr.arc(x, y, 14*s, a, a + rnd.uniform(3.4, 5.6)); cr.set_source_rgb(*shade(col, 1)); cr.stroke()
        cr.set_line_width(1.4*s); cr.arc(x, y, 9*s, a, a + 4); cr.set_source_rgba(1, .92, .96, .9); cr.stroke()
    elif kind == "strip":
        cr.set_line_cap(cairo.LINE_CAP_ROUND); cr.set_line_width(8*s)
        cr.arc(x, y, 18*s, a, a + 1.4); cr.set_source_rgb(*shade(col, rnd.uniform(.85, 1.2))); cr.stroke()
    elif kind == "stick":
        cr.set_line_cap(cairo.LINE_CAP_ROUND); dx, dy = math.cos(a)*20*s, math.sin(a)*20*s
        for w, k in ((10, .72), (7, 1.05)):
            cr.move_to(x-dx, y-dy); cr.line_to(x+dx, y+dy); cr.set_line_width(w*s); cr.set_source_rgb(*shade(col, k)); cr.stroke()
    elif kind == "floret":
        cr.set_line_width(7*s); cr.move_to(x, y); cr.line_to(x + math.cos(a)*18*s, y + math.sin(a)*18*s); cr.set_source_rgb(*shade(col, 1.35)); cr.stroke()
        for dx, dy, r in ((0, 0, 10), (-9, -4, 8), (8, -6, 8), (-3, 9, 8), (9, 6, 7)): sphere(cr, x+dx*s, y+dy*s, r*s, col, 1.3)
    elif kind in ("dot", "berry"):
        for _ in range(3): sphere(cr, x + rnd.uniform(-12, 12)*s, y + rnd.uniform(-12, 12)*s, rnd.uniform(6.5, 8.5)*s, col, 1.45 if kind == "berry" else 1.25)
    elif kind == "sprout":
        for _ in range(3):
            px, py = x + rnd.uniform(-10, 10)*s, y + rnd.uniform(-10, 10)*s; t = rnd.random()*TAU
            cr.set_line_width(2.2*s); cr.move_to(px, py); cr.curve_to(px+8*s, py-8*s, px+14*s, py+3*s, px+20*s*math.cos(t), py+20*s*math.sin(t))
            cr.set_source_rgb(.97, .97, .88); cr.stroke(); ellipse(cr, px, py, 7*s, 5*s, t, "#8aa53e")
    elif kind == "nut":
        cr.save(); cr.translate(x, y); cr.rotate(a); ellipse(cr, 0, 0, 12*s, 8*s, 0, shade(col, .8)); ellipse(cr, -1*s, -1*s, 10*s, 6*s, 0, shade(col, 1.12))
        cr.move_to(-8*s, 0); cr.curve_to(-2*s, -3*s, 3*s, 3*s, 8*s, 0); cr.set_source_rgba(.3, .15, .05, .45); cr.set_line_width(1.2*s); cr.stroke(); cr.restore()
    elif kind == "seed":
        for _ in range(6): ellipse(cr, x + rnd.uniform(-13, 13)*s, y + rnd.uniform(-13, 13)*s, 4.6*s, 2.6*s, rnd.random()*TAU, shade(col, rnd.uniform(.85, 1.15)))
    elif kind == "puff":
        sphere(cr, x, y, 14*s, col, 1.2)
        for _ in range(3): circle(cr, x+rnd.uniform(-6, 6)*s, y+rnd.uniform(-6, 6)*s, 2.4*s, "#a7764a", .7)
    elif kind == "wedge":
        cr.move_to(x, y); cr.arc(x, y, 24*s, a, a + 1.9); cr.close_path(); cr.set_source_rgb(*shade(col, 1)); cr.fill()
        cr.move_to(x, y); cr.arc(x, y, 18*s, a+.15, a + 1.75); cr.close_path(); cr.set_source_rgb(*shade(col, 1.6)); cr.fill()
    else:
        sphere(cr, x, y, 9*s, col)

def scatter(cr, rnd, kind, col, x, y, rx, ry, n, s):
    """n pieces spread over an ellipse with a sunflower layout so they never clump."""
    off = rnd.random() * TAU
    for i in range(n):
        d = math.sqrt((i + .5) / n); t = i * 2.39996 + off
        piece(cr, rnd, kind, col, x + math.cos(t)*d*rx + rnd.uniform(-4, 4), y + math.sin(t)*d*ry + rnd.uniform(-4, 4), s * rnd.uniform(.9, 1.1))

def mound(cr, rnd, col, x, y, r, long=True):
    for k, a in ((1.0, .12), (.96, .1)): circle(cr, x+4, y+7, r*k, (0, 0, 0), a)
    sphere(cr, x, y, r*.93, shade(col, .94), 1.3)
    for _ in range(int(r*r*.11)):
        d = math.sqrt(rnd.random())*r*.95; t = rnd.random()*TAU
        ellipse(cr, x+math.cos(t)*d, y+math.sin(t)*d, 5.5 if long else 4, 2.3 if long else 3.6, rnd.random()*TAU, shade(col, rnd.uniform(.86, 1.22)))

def disc(cr, rnd, col, x, y, r):
    shadow(cr, x, y, r*.97, .03, 8, 6)
    g = cairo.RadialGradient(x-r*.3, y-r*.3, r*.1, x, y, r); g.add_color_stop_rgb(0, *shade(col, 1.18)); g.add_color_stop_rgb(1, *shade(col, .9))
    pts = [(x+math.cos(i*TAU/14)*r*rnd.uniform(.97, 1.02), y+math.sin(i*TAU/14)*r*rnd.uniform(.95, 1.0)) for i in range(14)]
    cr.move_to(*pts[0])
    for i in range(1, 15):
        p, q = pts[i-1], pts[i % 14]; mx, my = x + ((p[0]+q[0])/2 - x)*1.035, y + ((p[1]+q[1])/2 - y)*1.035
        cr.curve_to(mx, my, mx, my, *q)
    cr.set_source(g); cr.fill()
    for _ in range(int(r*.2)):
        d = math.sqrt(rnd.random())*r*.8; t = rnd.random()*TAU
        ellipse(cr, x+math.cos(t)*d, y+math.sin(t)*d, rnd.uniform(4, 12), rnd.uniform(3, 8), rnd.random()*TAU, shade(col, .55), rnd.uniform(.2, .55))

def liquid(cr, rnd, col, x, y, r, swirl=True):
    g = cairo.RadialGradient(x-r*.3, y-r*.35, r*.1, x, y, r); g.add_color_stop_rgb(0, *shade(col, 1.14)); g.add_color_stop_rgb(1, *shade(col, .86))
    cr.arc(x, y, r, 0, TAU); cr.set_source(g); cr.fill()
    if swirl:
        cr.set_line_cap(cairo.LINE_CAP_ROUND)
        for k, a in ((.62, .5), (.36, .35)):
            t = rnd.random()*TAU; cr.arc(x, y, r*k, t, t+2.2); cr.set_source_rgba(1, 1, 1, a*.6); cr.set_line_width(r*.045); cr.stroke()
    for _ in range(int(r*.35)):
        d = math.sqrt(rnd.random())*r*.85; t = rnd.random()*TAU
        circle(cr, x+math.cos(t)*d, y+math.sin(t)*d, rnd.uniform(.8, 2.2), shade(col, .55), .45)

def bowl(cr, x, y, r, body="#f4efe6", rim="#ffffff"):
    shadow(cr, x, y, r, .055, 22, 14)
    sphere(cr, x, y, r, body, 1.5); circle(cr, x, y, r*.93, rim); circle(cr, x, y+2, r*.86, shade(body, .86))

def plate(cr, x, y, r, col):
    shadow(cr, x, y, r, .045, 24, 14)
    sphere(cr, x, y, r, col, 1.4)
    g = cairo.LinearGradient(x, y-r, x, y+r); g.add_color_stop_rgb(0, *shade(col, .9)); g.add_color_stop_rgb(1, *shade(col, 1.45))
    cr.arc(x, y, r*.8, 0, TAU); cr.set_source(g); cr.fill()

def steel(cr, x, y, r):
    shadow(cr, x, y, r, .05, 24, 14)
    g = cairo.LinearGradient(x-r, y-r, x+r, y+r)
    for p, v in ((0, .93), (.3, .70), (.52, .9), (.75, .68), (1, .84)): g.add_color_stop_rgb(p, v, v, v*1.02)
    cr.arc(x, y, r, 0, TAU); cr.set_source(g); cr.fill()
    cr.arc(x, y, r*.91, 0, TAU); cr.set_source_rgba(1, 1, 1, .28); cr.fill()
    cr.set_line_width(3); cr.arc(x, y, r*.91, 0, TAU); cr.set_source_rgba(.35, .37, .4, .35); cr.stroke()

# ---------------- dish composition ----------------
LIQUIDS = {"liquid"}
PALETTES = [("#e9dccb", "#d9c4a5"), ("#2f4b3c", "#1f3429"), ("#c8694a", "#a94f36"), ("#e3e8dc", "#c6d0bb"), ("#33404f", "#222c38"), ("#f0e3c2", "#dcc593"), ("#7b3f4c", "#5d2c37"), ("#d6e2e4", "#b4c8cc")]
PLATES = ["#f6f1e8", "#eef1ee", "#f3e9dc", "#e8edf2", "#2f3a3d"]

def parts(items):
    out = []
    for it in items:
        i = ING[it["key"]]
        if it["g"] > 0 and i["art"] != "none": out.append((i, it["g"]))
    return out

def count(i, g):
    per = {"egg": 50, "fish": 55, "meat": 16, "prawn": 20, "cubes": 16, "chunk": 16, "leaf": 7, "slice": 22, "coin": 14, "dot": 9,
           "nut": 2.2, "seed": 4, "floret": 16, "stick": 12, "strip": 10, "rings": 14, "puff": 3, "berry": 14, "sprout": 10, "herb": 4, "wedge": 10, "omelette": 40}
    n = math.ceil(g / per.get(i["art"], 15))
    lo, hi = {"egg": (1, 4), "fish": (1, 3), "omelette": (1, 3), "wedge": (1, 1)}.get(i["art"], (3, 16))
    return max(lo, min(hi, n))

def gravy_colour(keys):
    if keys & {"spinach", "greens"}: return "#4f7a2c"
    if "coconut" in keys: return "#e8a23c"
    if "tomato" in keys: return "#c4471f"
    return "#d08a22"

def background(cr, rnd, pal, cloth=True):
    a, b = pal
    g = cairo.LinearGradient(0, 0, W, H); g.add_color_stop_rgb(0, *rgb(a)); g.add_color_stop_rgb(1, *rgb(b))
    cr.set_source(g); cr.paint()
    for _ in range(1400):
        x, y = rnd.uniform(0, W), rnd.uniform(0, H); cr.move_to(x, y); cr.rel_line_to(rnd.uniform(3, 10), 0)
        cr.set_source_rgba(1, 1, 1, rnd.uniform(.02, .08)); cr.set_line_width(1); cr.stroke()
    if cloth:
        cr.save(); cr.translate(rnd.choice((40, W-40)), rnd.choice((H-30, 30))); cr.rotate(rnd.uniform(-.6, .6))
        rrect(cr, -90, -60, 180, 120, 10); cr.set_source_rgba(1, 1, 1, .17); cr.fill()
        for k in range(-4, 5): cr.move_to(-90, k*13); cr.line_to(90, k*13); cr.set_source_rgba(1, 1, 1, .12); cr.set_line_width(3); cr.stroke()
        cr.restore()

def side_bowl(cr, rnd, i, g, x, y, r, gravy=None):
    """A katori holding one ingredient (or pieces in gravy)."""
    bowl(cr, x, y, r, "#cfd2d4", "#eef0f1"); inner = r*.84
    art = i["art"]
    if art in ("liquid", "porridge"): liquid(cr, rnd, i["color"], x, y, inner)
    else:
        liquid(cr, rnd, gravy or "#c98a2e", x, y, inner, swirl=False)
        scatter(cr, rnd, art, i["color"], x, y, inner*.72, inner*.72, min(count(i, g), 8), r/95)

def sprinkle(cr, rnd, items, x, y, r):
    for i, g in items:
        if i["art"] == "herb": scatter(cr, rnd, "herb", i["color"], x, y, r*.55, r*.5, 3, .8)

def thali(cr, rnd, ps, keys):
    cx, cy = 320, 240; steel(cr, cx, cy, 225)
    flats = [(i, g) for i, g in ps if i["art"] == "flat"]
    grains = [(i, g) for i, g in ps if i["art"] in ("grain", "noodle")]
    liquids = [(i, g) for i, g in ps if i["art"] in ("liquid", "porridge") and i["key"] != "water"]
    proteins = [(i, g) for i, g in ps if i["art"] in ("meat", "fish", "egg", "prawn") or i["key"] in ("paneer", "soya", "tofu", "rajma", "chana", "kalachana", "matki", "lobia", "besan")]
    veg = [(i, g) for i, g in ps if i["art"] not in ("flat", "idli", "grain", "noodle", "liquid", "porridge", "herb", "wedge", "nut", "seed") and (i, g) not in proteins]
    bowls = []
    for i, g in proteins[:2]: bowls.append(("p", i, g))
    if veg: bowls.append(("v", None, None))
    for i, g in sorted(liquids, key=lambda p: p[0]["key"] in ("curd", "buttermilk", "milk"))[:2]: bowls.append(("l", i, g))
    for n, (kind, i, g) in enumerate(bowls[:4]):
        t = math.radians([-148, -92, -36, 14][n]); x, y = cx + math.cos(t)*137, cy + math.sin(t)*137; r = 63
        if kind == "l": side_bowl(cr, rnd, i, g, x, y, r)
        elif kind == "p": side_bowl(cr, rnd, i, g, x, y, r, gravy_colour(keys))
        else:
            bowl(cr, x, y, r, "#cfd2d4", "#eef0f1"); circle(cr, x, y, r*.82, "#b8862c", .55)
            for vi, vg in veg[:3]: scatter(cr, rnd, vi["art"], vi["color"], x, y, r*.6, r*.6, max(3, min(7, count(vi, vg))), .66)
    if any(i["art"] == "idli" for i, g in ps): idlis(cr, cx-10, cy+78)
    if flats:
        i = flats[0][0]
        for k, (dx, dy) in enumerate(((-72, 92), (-38, 78))): disc(cr, rnd, i["color"], cx+dx, cy+dy, 78 - k*3)
    if grains:
        i, g = grains[0]
        if i["art"] == "noodle": noodles(cr, rnd, i["color"], cx+(62 if flats else 0), cy+80, 70)
        else: mound(cr, rnd, i["color"], cx+(72 if flats else 0), cy+(88 if flats else 62), 66 if flats else 96)
    if not flats and not grains and len(bowls) < 3 and not any(i["art"] == "idli" for i, g in ps): mound(cr, rnd, "#f3e8c8", cx, cy+70, 70)
    for n, (i, g) in enumerate([(i, g) for i, g in ps if i["art"] in ("wedge", "herb", "nut", "seed")][:2]):
        scatter(cr, rnd, i["art"], i["color"], cx+132-n*24, cy+88+n*40, 22, 18, 3, .8)

def noodles(cr, rnd, col, x, y, r):
    cr.set_line_cap(cairo.LINE_CAP_ROUND)
    for _ in range(46):
        px, py = x + rnd.uniform(-r, r)*.7, y + rnd.uniform(-r, r)*.55
        cr.move_to(px, py); cr.curve_to(px+rnd.uniform(-40, 40), py+rnd.uniform(-40, 40), px+rnd.uniform(-40, 40), py+rnd.uniform(-40, 40), px+rnd.uniform(-30, 30), py+rnd.uniform(-30, 30))
        cr.set_line_width(5); cr.set_source_rgb(*shade(col, rnd.uniform(.88, 1.2))); cr.stroke()

def bowl_dish(cr, rnd, ps, keys, soup=False):
    cx, cy, R = 320, 240, 205
    pal = rnd.choice([("#f4efe6", "#fffaf1"), ("#31555a", "#f3eee4"), ("#8c4a3a", "#f7ecdf"), ("#e9e4da", "#ffffff"), ("#2e3338", "#e9e5dc")])
    bowl(cr, cx, cy, R, *pal); r = R*.84
    bases = [(i, g) for i, g in ps if i["art"] in ("grain", "porridge", "liquid") and i["key"] != "water"]
    leaves = [(i, g) for i, g in ps if i["art"] == "leaf"]
    vol = {"porridge": 6, "grain": 4}
    base = max(bases, key=lambda p: p[1] * vol.get(p[0]["art"], 1)) if bases else None
    if soup:
        col = gravy_colour(keys) if keys & {"tomato", "masoor", "spinach", "peanutbutter"} else ("#d9a43a" if "moong" in keys else "#d8b878")
        liquid(cr, rnd, col, cx, cy, r, swirl=False); base = None
        if any(i["art"] == "noodle" for i, g in ps): noodles(cr, rnd, "#efd9a0", cx-30, cy+20, 95)
    elif base:
        i = base[0]
        if i["art"] == "grain": liquid(cr, rnd, shade_hex(i["color"], .9), cx, cy, r, False); mound(cr, rnd, i["color"], cx, cy, r*.9)
        else: liquid(cr, rnd, i["color"], cx, cy, r)
    else:
        circle(cr, cx, cy, r, "#e6dcc4")
        if leaves: scatter(cr, rnd, "leaf", leaves[0][0]["color"], cx, cy, r*.82, r*.82, 30, 1.45)
    tops = [(i, g) for i, g in ps if (base is None or i["key"] != base[0]["key"]) and i["art"] not in ("herb", "noodle", "flat") and i["key"] != "water"
            and not (i["art"] in ("leaf",) and not base and not soup) and not (soup and i["art"] in ("liquid", "porridge", "dot") and i["key"] in ("moong", "masoor", "toor"))
            and i["art"] not in ("grain",)]
    tops = [p for p in tops if p[0]["art"] not in ("liquid",)]
    tops.sort(key=lambda p: -p[1]); tops = tops[:6]
    off = rnd.random()*TAU
    for n, (i, g) in enumerate(tops):
        t = off + n*TAU/max(1, len(tops)); d = 0 if len(tops) == 1 else r*.52
        x, y = cx + math.cos(t)*d, cy + math.sin(t)*d
        art = "dot" if i["art"] == "porridge" else i["art"]
        if art == "porridge": liquid(cr, rnd, i["color"], x, y, 30)
        else: scatter(cr, rnd, art, i["color"], x, y, r*.29, r*.29, (1 if art == "wedge" else min(max(count(i, g), 6 if art not in ("egg", "fish") else 1), 11)), 1.4)
    sprinkle(cr, rnd, ps, cx, cy, r)

def shade_hex(c, k):
    return "#%02x%02x%02x" % tuple(int(v*255) for v in shade(c, k))

def plate_dish(cr, rnd, ps, keys, flat=False):
    cx, cy, R = 320, 240, 218
    col = rnd.choice(PLATES); plate(cr, cx, cy, R, col)
    flats = [(i, g) for i, g in ps if i["art"] in ("flat", "toast")]
    grains = [(i, g) for i, g in ps if i["art"] in ("grain", "noodle")]
    dips = [(i, g) for i, g in ps if i["art"] in ("liquid", "porridge") and i["key"] != "water" and i["key"] not in ("milk", "soymilk", "almondmilk")]
    rest = [(i, g) for i, g in ps if i["art"] not in ("flat", "toast", "idli", "grain", "noodle", "liquid", "porridge", "herb")]
    if any(i["art"] == "idli" for i, g in ps):
        idlis(cr, cx-30, cy+5); spots = [(cx+115, cy-70), (cx+105, cy+90)]
    elif flats:
        i = flats[0][0]
        if i["art"] == "toast":
            for dx, ang in ((-70, -.22), (38, .16)):
                cr.save(); cr.translate(cx+dx, cy+10); cr.rotate(ang)
                for off, c2 in ((0, "#8f5524"), (-8, "#e9bd77")):
                    rrect(cr, -64+off*-.6, -70+off*-.6, 128+off*1.2, 140+off*1.2, 30); cr.set_source_rgb(*rgb(c2)); cr.fill()
                cr.restore()
            fx, fy, fr = cx-16, cy+10, 110
        else:
            disc(cr, rnd, i["color"], cx-55, cy+22, 118); disc(cr, rnd, i["color"], cx-18, cy-6, 116)
            fx, fy, fr = cx-18, cy-6, 80
        for vi, vg in rest[:4]:
            scatter(cr, rnd, "herb" if flat else vi["art"], vi["color"], fx, fy, fr*.75, fr*.7, 4 if flat else min(count(vi, vg), 6), .8)
        spots = [(cx+128, cy-52), (cx+105, cy+92)]
    else:
        if grains:
            i = grains[0][0]
            noodles(cr, rnd, i["color"], cx-60, cy, 100) if i["art"] == "noodle" else mound(cr, rnd, i["color"], cx-78, cy+10, 92)
            centres = [(cx+62, cy-62), (cx+72, cy+70), (cx-25, cy-108), (cx-20, cy+112), (cx+128, cy+8)]
        else:
            centres = [(cx-68, cy-48), (cx+72, cy-40), (cx-42, cy+76), (cx+80, cy+72), (cx+4, cy-108), (cx-118, cy+28)]
        main = sorted(rest, key=lambda p: (p[0]["art"] not in ("meat", "fish", "cubes", "egg", "prawn", "omelette"), -p[1]))[:len(centres)]
        for (i, g), (x, y) in zip(main, centres):
            big = i["art"] in ("meat", "fish", "cubes", "egg", "prawn", "omelette")
            scatter(cr, rnd, i["art"], i["color"], x, y, 58 if big else 50, 52 if big else 44, (1 if i["art"] == "wedge" else min(max(count(i, g), 1 if i["art"] in ("egg", "fish", "omelette") else 5), 9)), 1.55 if big else 1.2)
        spots = [(cx+120, cy+100), (cx-118, cy-92)]
    for (i, g), (x, y) in zip(dips[:2], spots): side_bowl(cr, rnd, i, g, x, y, 54)
    sprinkle(cr, rnd, ps, cx, cy, 150)

def glass(cr, rnd, ps, keys):
    main = max(ps, key=lambda p: (p[0]["key"] not in ("water",), p[1]))[0] if ps else None
    col = {"water": "#e9efd2"}.get(main["key"], main["color"]) if main else "#e9efd2"
    if "mango" in keys: col = "#fbbf3a"
    if "berries" in keys: col = "#a4588f"
    if "spinach" in keys: col = "#8fbf4f"
    if "tea" in keys: col = "#c99a3e"
    if "banana" in keys and not keys & {"berries", "spinach"}: col = "#f0dcae"
    if "sattu" in keys: col = "#d8bd86"
    if "amla" in keys: col = "#b6d25c"
    x, top, bot, wt, wb = 320, 78, 410, 104, 82
    for k in range(10): ellipse(cr, x+14, bot+8, wb+34-k*3, 26-k, 0, (0, 0, 0), .025)
    def body(t, b, a, c):
        cr.move_to(x-a, t); cr.line_to(x+a, t); cr.line_to(x+c, b-14); cr.curve_to(x+c-4, b+8, x-c+4, b+8, x-c, b-14); cr.close_path()
    body(top, bot, wt, wb); cr.set_source_rgba(1, 1, 1, .32); cr.fill()
    lvl = top+52; a = wt - (wt-wb)*(lvl-top)/(bot-top) - 8
    g = cairo.LinearGradient(x-wt, 0, x+wt, 0); g.add_color_stop_rgb(0, *shade(col, .82)); g.add_color_stop_rgb(.45, *shade(col, 1.12)); g.add_color_stop_rgb(1, *shade(col, .88))
    body(lvl, bot-9, a, wb-8); cr.set_source(g); cr.fill()
    ellipse(cr, x, lvl, a, 15, 0, shade(col, 1.28))
    cr.save(); cr.translate(x, top); cr.scale(1, .17); cr.arc(0, 0, wt, 0, TAU); cr.restore(); cr.set_source_rgba(1, 1, 1, .85); cr.set_line_width(5); cr.stroke()
    cr.move_to(x-wt+22, top+32); cr.line_to(x-wb+22, bot-40); cr.set_source_rgba(1, 1, 1, .45); cr.set_line_width(12); cr.set_line_cap(cairo.LINE_CAP_ROUND); cr.stroke()
    for i, g_ in [p for p in ps if p[0]["key"] not in ("water",) and p[0]["art"] not in ("liquid", "porridge")][:3]:
        scatter(cr, rnd, i["art"], i["color"], x+rnd.choice((-160, 165)), 380+rnd.uniform(-25, 15), 45, 24, min(count(i, g_), 4), 1.2)
    scatter(cr, rnd, "herb", "#3c9a3f", x+18, lvl, 30, 6, 2, 1.0)

def adjust(rec, ps, keys):
    """Batters and dals become idlis, dosas or chillas; khichdi gets its turmeric colour."""
    rid = rec["id"]
    if "idli" in rid:
        ps = [p for p in ps if p[0]["key"] not in ("samak",)]
        ps.append((dict(key="idli", art="idli", color="#fbf8ee"), 150))
    elif (rec["style"] == "flat" or any(w in rid for w in ("dosa", "uttapam", "appam", "adai", "pesarattu", "chilla", "cheela"))) and not any(p[0]["art"] == "flat" for p in ps):
        col = "#cfae3c" if keys & {"moong"} else ("#c98f4e" if "ragi" in keys else "#e3ae58")
        ps = [p for p in ps if p[0]["key"] not in ("moong", "toor", "rice", "urad")]
        ps.append((dict(key="batter", art="flat", color=col), 100))
    elif rec["style"] == "bowl" and "porridge" in rid and keys & {"ragi", "bajra"}:
        ps = [p for p in ps if p[0]["key"] not in ("milk", "ragi", "bajra")]
        ps.append((dict(key="millet", art="porridge", color="#9a6a52" if "ragi" in keys else "#c6b187"), 300))
    elif "khichdi" in rid or "bisi" in rid:
        base = "#c3a15c" if "bajra" in keys else "#eab93f"
        ps = [p for p in ps if p[0]["key"] not in ("rice", "moong", "bajra", "toor", "samak")]
        ps.append((dict(key="khichdi", art="grain", color=base), 300))
    return ps

def idlis(cr, x, y):
    for dx, dy in ((-46, -14), (40, -24), (2, 40)):
        for k in range(6): circle(cr, x+dx+3, y+dy+8, 45-k*2, (0, 0, 0), .025)
        sphere(cr, x+dx, y+dy, 43, "#f6f1e2", 1.7)

def render(rec, out):
    rnd = random.Random(zlib.crc32(rec["id"].encode()))
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H); cr = cairo.Context(surf)
    cr.set_antialias(cairo.ANTIALIAS_GOOD)
    background(cr, rnd, PALETTES[rnd.randrange(len(PALETTES))])
    ps = parts(rec["items"]); keys = {i["key"] for i, _ in ps}
    ps = adjust(rec, ps, keys)
    style = rec["style"]
    if style == "thali": thali(cr, rnd, ps, keys)
    elif style == "bowl": bowl_dish(cr, rnd, ps, keys)
    elif style == "soup": bowl_dish(cr, rnd, ps, keys, soup=True)
    elif style == "glass": glass(cr, rnd, ps, keys)
    else: plate_dish(cr, rnd, ps, keys, flat=style == "flat")
    surf.flush()
    img = Image.frombuffer("RGBA", (W, H), bytes(surf.get_data()), "raw", "BGRA", 0, 1).convert("RGB")
    img.save(out, "WEBP", quality=78, method=4)

if __name__ == "__main__":
    out = ROOT / "img"; out.mkdir(exist_ok=True)
    for old in out.glob("*.webp"): old.unlink()
    for rec in data["recipes"]: render(rec, out / f"{rec['id']}.webp")
    print(len(data["recipes"]), "illustrations")
