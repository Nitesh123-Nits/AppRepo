import type { Reference } from "@/lib/types";
export const scholar = (r: Reference) => `https://scholar.google.com/scholar?q=${encodeURIComponent(`${r.title} ${r.authors.split(",")[0]} ${r.year}`)}`;
export default function Refs({ items }: { items: Reference[] }) {
  return <ul className="mt-5 space-y-4">{items.map((r) => <li key={r.id} className="border-l-2 border-line pl-4"><a href={scholar(r)} target="_blank" rel="noreferrer" className="link">{r.title}</a><p className="text-[.98rem] text-muted">{r.authors} ({r.year}). {r.outlet}. {r.type === "book" ? "Book" : r.type === "review" ? "Research review" : "Research paper"}</p></li>)}</ul>;
}
