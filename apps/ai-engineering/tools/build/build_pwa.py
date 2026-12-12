import os, json, re, html as H
from parse import load
from build_pdf import code_css, TITLE, SUB, TAG, AUTHOR

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT = os.path.join(ROOT, "out", "pwa")
VERSION = "v4-2026-12-12"

def plain(h): return re.sub(r"\s+", " ", H.unescape(re.sub(r"<[^>]+>", " ", h))).strip()

def main():
    b = load()
    chapters = []
    for c in b["front"]:
        chapters.append({"id": c["id"], "num": "", "title": c["title"], "part": "Start here", "pno": "", "html": c["html"]})
    for p in b["parts"]:
        for c in p["chapters"]:
            chapters.append({"id": c["id"], "num": c["num"], "title": c["title"], "part": p["title"], "pno": p["no"], "html": c["html"]})
    for c in b["back"]:
        chapters.append({"id": c["id"], "num": "", "title": c["title"], "part": "Appendix", "pno": "", "html": c["html"]})
    for c in chapters: c["text"] = plain(c["html"])
    parts = [{"no": p["no"], "title": p["title"], "tagline": p["tagline"], "ids": [c["id"] for c in p["chapters"]]} for p in b["parts"]]
    data = {"chapters": chapters, "parts": parts, "front": [c["id"] for c in b["front"]], "back": [c["id"] for c in b["back"]]}
    tpl = open(os.path.join(ROOT, "build", "pwa_template.html"), encoding="utf-8").read()
    page = (tpl.replace("/*CODECSS*/", code_css().replace("pre.code", ".prose pre.code"))
               .replace("__DATA__", json.dumps(data, ensure_ascii=False).replace("</", "<\\/"))
               .replace("__TITLE__", TITLE).replace("__SUB__", SUB).replace("__TAG__", TAG)
               .replace("__AUTHOR__", AUTHOR).replace("__VERSION__", VERSION))
    open(os.path.join(OUT, "index.html"), "w", encoding="utf-8").write(page)
    manifest = {"name": f"{TITLE}: {SUB}", "short_name": "AI Engineering", "start_url": "./", "scope": "./",
                "display": "standalone", "background_color": "#F6F5F1", "theme_color": "#4C47C9",
                "description": TAG, "icons": [
                    {"src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png"},
                    {"src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png"},
                    {"src": "icons/icon-512-maskable.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}]}
    json.dump(manifest, open(os.path.join(OUT, "manifest.webmanifest"), "w"), indent=1)
    sw = f"""const CACHE='ai-eng-{VERSION}';
const ASSETS=['./','./index.html','./manifest.webmanifest','./listen.js','./listen.css','./Lora-Variable.ttf','./icons/icon-192.png','./icons/icon-512.png','./icons/icon-512-maskable.png'];
self.addEventListener('install',e=>{{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()));}});
self.addEventListener('activate',e=>{{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));}});
self.addEventListener('fetch',e=>{{if(e.request.method!=='GET')return;
 e.respondWith(caches.match(e.request,{{ignoreSearch:true}}).then(r=>r||fetch(e.request).then(res=>{{
  if(res.ok&&new URL(e.request.url).origin===location.origin){{const cp=res.clone();caches.open(CACHE).then(c=>c.put(e.request,cp));}}return res;}}).catch(()=>caches.match('./index.html'))));}});
"""
    open(os.path.join(OUT, "sw.js"), "w").write(sw)
    print("pwa ok", len(chapters), "screens", os.path.getsize(os.path.join(OUT, "index.html")) // 1024, "KB")

if __name__ == "__main__": main()
