export interface ChapterRef { id: string; no: string; title: string; part: string; minutes: number; hasNotes: boolean }
export interface BookMeta {
  id: string; position: number; title: string; subtitle: string; authors: string;
  edition: string; about: string; color: string; theme: string; motif: string; source: string;
}
export interface BookSummary extends BookMeta { chapters: ChapterRef[] }
export interface Library { version: string; books: BookSummary[] }

export interface LaneNode { label: string; text: string }
export interface Diagram { title: string; rows: LaneNode[][] }
export interface CodeSample { lang: string; title: string; text: string }
export interface Chapter {
  id: string; no: string; title: string; part: string; minutes: number; unavailable: string;
  summary: string[]; depth: string[]; concepts: { name: string; text: string }[]; principles: string[]; examples: string[]; realWorld: string[];
  code: CodeSample[]; diagrams: Diagram[]; takeaways: string[]; questions: { q: string; a: string }[]; revision: string[];
}
export interface Book extends BookMeta { chapters: Chapter[] }
