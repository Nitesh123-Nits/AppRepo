"use client";
// The hero: Rubin's figure, two faces or one vase, drawn as engraved contour lines lit by a moving lamp.
import { useEffect, useRef } from "react";
import { faceAt, skullAt } from "@/lib/art";

const LINES = 40, STEPS = 150;
const FACE_X = Array.from({ length: STEPS + 1 }, (_, i) => faceAt(i / STEPS)), SKULL_X = Array.from({ length: STEPS + 1 }, (_, i) => skullAt(i / STEPS));

export default function Vase({ figure, className = "" }: { figure: "faces" | "vase"; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null), fig = useRef(figure); fig.current = figure;
  useEffect(() => {
    const cv = ref.current!, g = cv.getContext("2d")!; let w = 0, h = 0, raf = 0, on = true, mix = fig.current === "vase" ? 1 : 0;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches, lamp = { x: 0.5, y: 0.45, tx: 0.5, ty: 0.45, held: 0 };
    const size = () => { const d = Math.min(2, devicePixelRatio || 1); w = cv.clientWidth; h = cv.clientHeight; cv.width = w * d; cv.height = h * d; g.setTransform(d, 0, 0, d, 0, 0); };
    const draw = (now: number) => {
      const t = now / 1000, target = fig.current === "vase" ? 1 : 0; mix += (target - mix) * (still ? 1 : 0.05);
      if (now - lamp.held > 1800) { lamp.tx = 0.5 + Math.sin(t * 0.32) * 0.34; lamp.ty = 0.46 + Math.cos(t * 0.23) * 0.2; }
      lamp.x += (lamp.tx - lamp.x) * (still ? 1 : 0.06); lamp.y += (lamp.ty - lamp.y) * (still ? 1 : 0.06);
      g.clearRect(0, 0, w, h);
      const H = Math.min(h * 0.98, w * 1.02), top = (h - H) / 2, cx = w / 2, gap = H * 0.4, lx = lamp.x * w, ly = lamp.y * h, reach = Math.max(w, h) * 0.55;
      // The ground between the faces: becomes the vase when it is lit.
      const vase = new Path2D();
      for (let i = 0; i <= STEPS; i++) { const y = top + (i / STEPS) * H, x = cx - gap + FACE_X[i] * H; i ? vase.lineTo(x, y) : vase.moveTo(x, y); }
      for (let i = STEPS; i >= 0; i--) vase.lineTo(cx + gap - FACE_X[i] * H, top + (i / STEPS) * H);
      vase.closePath();
      const gl = g.createRadialGradient(cx, ly, 0, cx, ly, H * 0.62), k = 0.09 + mix * 0.91;
      gl.addColorStop(0, `rgba(250,222,164,${0.95 * k})`); gl.addColorStop(0.45, `rgba(214,166,84,${0.72 * k})`); gl.addColorStop(1, `rgba(120,64,44,${0.2 * k})`);
      g.fillStyle = gl; g.fill(vase);
      // Heads: contour lines that follow the profile and relax into the skull behind it.
      for (const side of [-1, 1]) for (let j = 0; j < LINES; j++) {
        const s = j / LINES, ease = s ** 0.8, back = s * H * 0.62;
        g.beginPath();
        for (let i = 0; i <= STEPS; i++) {
          const v = i / STEPS, wob = Math.sin(v * 7 + j * 0.35 + t * 0.5) * s * 0.012;
          const off = (FACE_X[i] * (1 - ease) + (SKULL_X[i] + wob) * ease) * H - back, x = cx + side * (gap - off), y = top + v * H;
          i ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        const mid = cx + side * (gap - 0.24 * H + back), near = Math.exp(-(((mid - lx) / reach) ** 2) * 3.4), base = (1 - s) ** 1.25;
        const a = (0.34 + 0.78 * near) * base * (1 - mix * 0.72);
        const gr = g.createLinearGradient(0, top, 0, top + H), pk = Math.min(0.85, Math.max(0.15, (ly - top) / H)), cold = side < 0 ? "104,140,240" : "150,120,214";
        gr.addColorStop(0, `rgba(${cold},${a * 0.3})`); gr.addColorStop(pk, j < 3 ? `rgba(255,232,188,${Math.min(1, a * 1.5)})` : `rgba(${cold},${a})`); gr.addColorStop(1, `rgba(${side < 0 ? "104,140,240" : "214,84,104"},${a * 0.1})`);
        g.strokeStyle = gr; g.lineWidth = j === 0 ? 1.8 : 1; g.stroke();
      }
      if (on && !still) raf = requestAnimationFrame(draw);
      else if (still && Math.abs(target - mix) > 0.01) raf = requestAnimationFrame(draw);
    };
    const kick = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); };
    const move = (e: PointerEvent) => { const b = cv.getBoundingClientRect(); if (e.clientY > b.bottom) return; lamp.tx = (e.clientX - b.left) / b.width; lamp.ty = Math.min(1, Math.max(0, (e.clientY - b.top) / b.height)); lamp.held = performance.now(); };
    size(); kick();
    const ro = new ResizeObserver(() => { size(); kick(); }), io = new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on) kick(); });
    ro.observe(cv); io.observe(cv); addEventListener("pointermove", move, { passive: true });
    const poke = () => still && kick(); cv.addEventListener("figure", poke);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); removeEventListener("pointermove", move); cv.removeEventListener("figure", poke); };
  }, []);
  useEffect(() => { ref.current?.dispatchEvent(new Event("figure")); }, [figure]);
  return <canvas ref={ref} className={className} role="img" aria-label={figure === "vase" ? "A glowing vase; its outline is also two faces" : "Two faces in profile looking at each other; the space between them has the shape of a vase"} />;
}
