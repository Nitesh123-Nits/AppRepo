import type { IndexEntry } from "@/lib/types";
/** Words people type that aren't in our titles. */
const SYNONYMS: Record<string, string> = { narcissist: "narcissistic", lying: "lie", liar: "lie", lies: "lie", abuse: "coercive control intimidation", toxic: "unhealthy manipulation", anxiety: "fear stress", dopamine: "reward", mbti: "personality types", introvert: "big five", confidence: "confidence posture", breakup: "break-ups", "break up": "break-ups", scam: "fear deceptive trust", habits: "habit", eq: "emotional intelligence", psychopath: "psychopathy", sociopath: "antisocial psychopathy", manipulator: "manipulation", loneliness: "alone", lonely: "alone", crush: "attraction", silent: "silent treatment", procrastination: "motivation", overthinking: "rumination negative", stonewalling: "silent treatment" };
const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim();
export function searchTopics(all: IndexEntry[], query: string): IndexEntry[] {
  const q = norm(query); if (!q) return all;
  const words = q.split(/\s+/).filter((w) => w.length > 1), alt = SYNONYMS[q] ? norm(SYNONYMS[q]).split(" ") : words.flatMap((w) => (SYNONYMS[w] ? norm(SYNONYMS[w]).split(" ") : []));
  const score = (t: IndexEntry) => {
    const title = norm(t.title), sum = norm(t.sum); let n = 0;
    if (title === q) n += 100; if (title.startsWith(q)) n += 40; if (title.includes(q)) n += 25;
    let hit = 0;
    for (const w of words) { const v = title.split(/\s+/).some((x) => x.startsWith(w)) ? 12 : title.includes(w) ? 8 : t.keys.includes(w) ? 4 : sum.includes(w) ? 3 : 0; if (v) hit++; n += v; }
    if (hit < words.length) n *= hit / Math.max(1, words.length) / 2;
    for (const w of alt) if (title.includes(w)) n += 9; else if (sum.includes(w)) n += 1;
    return n;
  };
  return all.map((t) => [t, score(t)] as const).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).map(([t]) => t);
}
