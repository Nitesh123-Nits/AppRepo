"""Full-bleed sandy-textured indigo cover background + PWA icons."""
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import os
OUT = os.path.join(os.path.dirname(__file__), "..", "out")
os.makedirs(OUT, exist_ok=True)

def sandy(w, h, top=(52, 50, 128), bottom=(26, 24, 70), seed=7):
    rng = np.random.default_rng(seed)
    yy = np.linspace(0, 1, h)[:, None]
    xx = np.linspace(0, 1, w)[None, :]
    t = np.clip(yy * 0.85 + (xx - 0.5) * 0.15, 0, 1)
    base = np.stack([top[i] + (bottom[i] - top[i]) * t for i in range(3)], -1)
    # soft vignette + light from top-left
    glow = np.exp(-(((xx - 0.25) ** 2) / 0.18 + ((yy - 0.15) ** 2) / 0.12)) * 26
    base += glow[..., None]
    fine = rng.normal(0, 9, (h, w))                       # sand grain
    coarse = np.array(Image.fromarray(rng.normal(128, 40, (h // 8, w // 8)).clip(0, 255).astype("uint8"))
                      .resize((w, h), Image.BICUBIC)).astype(float) - 128
    speck = (rng.random((h, w)) > 0.996) * rng.normal(30, 10, (h, w))
    tex = fine + coarse * 0.12 + speck
    img = np.clip(base + tex[..., None] * np.array([1.0, 0.95, 0.85]), 0, 255).astype("uint8")
    return Image.fromarray(img, "RGB")

if __name__ == "__main__":
    # PDF page 130x230mm -> 1536x2717 px at 300dpi
    sandy(1536, 2717).save(os.path.join(OUT, "cover-bg.jpg"), quality=90)
    os.makedirs(os.path.join(OUT, "pwa", "icons"), exist_ok=True)
    lora = "/usr/share/fonts/truetype/google-fonts/Lora-Variable.ttf"
    for size, maskable in [(192, False), (512, False), (512, True)]:
        im = sandy(size, size, seed=3)
        d = ImageDraw.Draw(im)
        f = ImageFont.truetype(lora, int(size * (0.34 if maskable else 0.42)))
        try: f.set_variation_by_name("Bold")
        except Exception: pass
        txt = "AI"
        bb = d.textbbox((0, 0), txt, font=f)
        x = (size - (bb[2] - bb[0])) / 2 - bb[0]; y = (size - (bb[3] - bb[1])) / 2 - bb[1] - size * 0.04
        d.text((x, y), txt, font=f, fill=(251, 248, 241))
        lw = size * (0.22 if maskable else 0.3)
        d.rounded_rectangle([size/2 - lw/2, size*0.70, size/2 + lw/2, size*0.70 + size*0.025],
                            radius=size*0.012, fill=(200, 137, 43))
        name = f"icon-{size}{'-maskable' if maskable else ''}.png"
        im.save(os.path.join(OUT, "pwa", "icons", name))
    print("ok")
