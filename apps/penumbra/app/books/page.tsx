import type { Metadata } from "next";
import { PageHead } from "@/components/bits";
import BookList from "@/components/BookList";
import { REFERENCES, citedBy } from "@/lib/content";
export const metadata: Metadata = { title: "Books and research", description: "Every book, research review and paper behind the library, with the topics that use it." };
export default function Books() {
  const items = REFERENCES.map((r) => ({ ...r, topics: citedBy(r.id).map(({ slug, title }) => ({ slug, title })) })).sort((a, b) => a.authors.localeCompare(b.authors));
  return <><PageHead title="Books and research"><p>The sources behind the library. Reviews summarise many studies, so they're usually the best place to start. Titles open a Google Scholar search.</p></PageHead><section className="wrap mt-12"><BookList items={items} /></section></>;
}
