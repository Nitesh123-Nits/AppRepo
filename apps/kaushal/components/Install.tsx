"use client";
import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { copyText } from "@/lib/client";
import { AGENTS, installCommand } from "@/lib/site";

export function CopyButton({ text, label, done = "Copied", className = "btn btn-small" }: { text: string | (() => Promise<string>); label: string; done?: string; className?: string }) {
  const [state, set] = useState<"" | "ok" | "no">("");
  const copy = async () => { let ok = false; try { ok = await copyText(typeof text === "string" ? text : await text()); } catch { /* shown below */ } set(ok ? "ok" : "no"); setTimeout(() => set(""), 2000); };
  return <button type="button" onClick={() => void copy()} className={className}>{state === "ok" ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}<span aria-live="polite">{state === "ok" ? done : state === "no" ? "Could not copy" : label}</span></button>;
}
/** @param address public address of a ZIP, or null for a bundle that exists only in this browser */
export function Install({ address }: { address: string | null }) {
  const [id, set] = useState("claude"), agent = AGENTS.find((a) => a.id === id)!;
  const text = address ? installCommand(address, agent.folder) : `mkdir -p ${agent.folder} && unzip -o ~/Downloads/kaushal-bundle.zip -d ${agent.folder}`;
  return (
    <div>
      <div role="group" aria-label="Coding agent" className="flex flex-wrap gap-2">{AGENTS.map((a) => <button key={a.id} type="button" className="pill" aria-pressed={a.id === id} onClick={() => set(a.id)}>{a.name}</button>)}</div>
      <p className="mt-3 text-sm text-mute">Run this in your project folder. {agent.note}</p>
      <pre className="code mt-2 !whitespace-pre-wrap break-all" tabIndex={0}>{text}</pre>
      <div className="mt-2"><CopyButton text={text} label="Copy command" /></div>
    </div>
  );
}
