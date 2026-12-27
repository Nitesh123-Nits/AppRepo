"use client";
import { useStore } from "@/lib/store";
export default function LabScore({ id, fallback }: { id: string; fallback: string }) { const r = useStore((s) => (s.ready ? s.results[id]?.score : undefined)); return <>{r ? (r.length < 22 ? `Last time: ${r}` : "Taken before") : fallback}</>; }
