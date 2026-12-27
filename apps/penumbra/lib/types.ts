export type Evidence = "solid" | "mixed" | "weak";
export type Status = "solid" | "mixed" | "contested";
export interface Named { name: string; text: string }
export interface Myth { myth: string; fact: string }
export interface Claim { grade: Evidence; text: string }

/** One knowledge page. Field names match the keys used in content/topics/*.txt (see README). */
export interface Topic {
  slug: string; title: string; cats: string[]; level: 1 | 2 | 3; status: Status; safety: boolean;
  sum: string; def: string; bg: string; brain: string; why: string; ethics: string;
  mech: Named[]; ex: string[]; daily: string[]; signs: string[]; myth: Myth[]; use: string[]; ev: Claim[];
  rel: string[]; refs: string[];
  /** Dark psychology pages */ harm?: string; scene?: string; notthis?: string; respond?: string[];
  /** Influence pages */ limits?: string; misuse?: string[];
  reflect?: string; observe?: string;
  words: number;
}
export interface Reference { id: string; type: "paper" | "review" | "book"; authors: string; year: number; title: string; outlet: string }
export interface CaseStudy {
  slug: string; title: string; kind: "research" | "fictional"; topics: string[];
  sum: string; scenario: string; background: string; patterns: string; mechIntro: string; mechanisms: Named[];
  interpretations: string; alternatives: string; lessons: string[]; applications: string[]; refs: string[]; words: number;
}
/** Compact record shipped to the browser for search, cards and lists. */
export interface IndexEntry { slug: string; title: string; sum: string; cats: string[]; level: number; status: Status; min: number; keys: string }
export interface Statement { slug: string; title: string; cats: string[]; text: string; grade: Evidence }
