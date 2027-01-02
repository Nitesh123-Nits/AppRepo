"use client";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function HomeSearch({ count }: { count: number }) {
  const [q, set] = useState(""), router = useRouter();
  return <form role="search" onSubmit={(e) => { e.preventDefault(); router.push(`/explore/${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`); }} className="flex gap-2">
    <div className="relative flex-1"><Search size={20} aria-hidden className="absolute left-3.5 top-1/2 -translate-y-1/2 text-mute" /><input id="search" type="search" aria-label="Search skills" value={q} onChange={(e) => set(e.target.value)} placeholder={`Search ${count} skills`} className="field !min-h-13 !pl-11 text-lg" autoComplete="off" /></div>
    <button className="btn btn-main !min-h-13">Search</button></form>;
}
