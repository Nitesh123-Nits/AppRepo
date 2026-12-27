import { artLines, toPath, type ArtKind } from "@/lib/art";
/** A line drawing for a subject. Decorative, so hidden from screen readers. */
export default function Art({ kind, seed, className = "", width = 0.45 }: { kind: ArtKind; seed?: string; className?: string; width?: number }) {
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden className={className} fill="none" stroke="currentColor" strokeWidth={width} strokeLinejoin="round">
      <path d={toPath(artLines(kind, seed))} vectorEffect="non-scaling-stroke" style={{ strokeWidth: width * 2 }} />
    </svg>
  );
}
