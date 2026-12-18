// Assembles the library: shelves, chapters in reading order, quote cards, search index. Pure data, no DOM.
(() => {
  const D = globalThis.STOA;
  const modArt = id => (D.path.find(m => m.lessons.some(l => l.id === id)) || {}).art || "porch";
  const stoicAuthors = /Marcus|Seneca|Epictetus|Musonius|Zeno|Cleanthes|Chrysippus|Cato|Posidonius|Hierocles/;

  // Stoic course lessons become chapters.
  const lessonCh = D.path.flatMap(m => m.lessons.map(l => ({
    id: l.id, shelf: "stoic", group: m.id, t: l.t, sub: l.idea, art: m.art,
    body: [...l.body, "## Try this", l.do, "## Ask yourself", l.ask], pts: [], real: "", q: l.q, lesson: true
  })));

  // Situation cards become short readable chapters.
  const momentCh = D.situations.map(s => ({
    id: "m-" + s.id, shelf: "moment", t: s.t, sub: s.feel, art: modArt(s.lesson),
    body: ["## What is happening", s.feel, "## The Stoic move", s.move, "## What you might say", s.say, "## Three steps", ...s.steps.map(x => "- " + x), "## What to avoid", s.avoid],
    pts: [], real: "", q: null, link: s.lesson
  }));

  const chapters = [...lessonCh, ...D.ch, ...momentCh];
  const byId = Object.fromEntries(chapters.map(c => [c.id, c]));

  const shelves = [
    { id: "stoic", t: "The Stoic Course", tag: "12 modules · 48 lessons", art: "porch", blurb: "The complete path: what Stoicism is, the dichotomy of control, mastering your mind, emotions, courage, decisions, discipline, people, leadership, prosperity and meaning.",
      groups: D.path.map(m => ({ id: m.id, t: `${m.n}. ${m.title}`, tag: m.tag, art: m.art, ids: m.lessons.map(l => l.id) })) },
    { id: "stoicdepth", t: "Stoicism in Depth", tag: "13 long chapters", art: "practice", blurb: "History, the three disciplines, Marcus, Epictetus, Seneca, Stoic ethics, practices, emotions, fate, criticisms, and how to read the texts honestly." },
    { id: "philosophies", t: "Great Philosophies", tag: "11 chapters", art: "agora", blurb: "From Socrates to Nietzsche, Confucius to the Gita: the major schools of the world, what they teach and when to use each." },
    { id: "people", t: "People Skills", tag: "10 chapters", art: "network", blurb: "Listening, reading people, influence, negotiation, hard conversations, boundaries, trust and working with managers." },
    { id: "power", t: "Politics & Power", tag: "10 chapters", art: "chess", blurb: "How power works: Machiavelli, Chanakya, Sun Tzu, Thucydides, political theory, propaganda, office politics and Gandhi." },
    { id: "mind", t: "Mind & Psychology", tag: "8 chapters", art: "brain", blurb: "The modern science behind Stoic practice: biases, decisions, emotions, habits, attention, resilience and self-knowledge." },
    { id: "wealth", t: "Wealth & Success", tag: "6 chapters", art: "sprout", blurb: "Money foundations, career capital, risk, patience and a fuller definition of success." },
    { id: "moment", t: "In the Moment", tag: `${momentCh.length} situations`, art: "mind", blurb: "Quick reading for hard moments: insulted, afraid, rejected, overwhelmed, tempted, treated unfairly." }
  ];
  for (const s of shelves) {
    s.ids = chapters.filter(c => c.shelf === s.id).map(c => c.id);
    s.count = s.ids.length;
    if (!s.groups) s.groups = null;
  }
  const shelfById = Object.fromEntries(shelves.map(s => [s.id, s]));

  // Quote cards: every quote in the library once, with a category.
  const catOfShelf = { stoic: "stoic", stoicdepth: "stoic", philosophies: "philosophy", people: "people", power: "power", mind: "mind", wealth: "wealth", moment: "stoic" };
  const seen = new Set(), quotes = [];
  const add = (q, c, from) => { if (!q || !q.t) return; const k = q.t.toLowerCase().replace(/[^a-z]/g, "").slice(0, 60); if (seen.has(k)) return; seen.add(k); quotes.push({ t: q.t, by: q.by, ref: q.ref, c, from }); };
  for (const q of D.quotes) add(q, stoicAuthors.test(q.by) || !q.c ? "stoic" : q.c);
  for (const q of D.quotes2) add(q, q.c);
  for (const c of chapters) if (c.q) add(c.q, stoicAuthors.test(c.q.by) && c.shelf !== "philosophies" ? (c.shelf === "stoic" ? "stoic" : catOfShelf[c.shelf]) : catOfShelf[c.shelf], c.id);
  quotes.forEach((q, i) => { q.id = "q" + i; });

  const cats = [{ id: "all", t: "All" }, { id: "stoic", t: "Stoic" }, { id: "philosophy", t: "Philosophy" }, { id: "people", t: "People" }, { id: "power", t: "Power" }, { id: "mind", t: "Mind" }, { id: "wealth", t: "Wealth" }];
  const catArt = { stoic: ["porch", "meaning", "courage", "discipline", "practice"], philosophy: ["agora", "mountain", "lotus", "garden", "lantern", "chariot", "balance", "peak"], people: ["network", "mirror", "bridge", "door"], power: ["chess", "citadel", "banners", "scales", "quill"], mind: ["brain", "compass", "sunrise", "mind"], wealth: ["sprout", "prosperity", "peak", "sunrise"] };

  D.lib = { chapters, byId, shelves, shelfById, quotes, cats, catArt, modArt, totals: { chapters: chapters.length, thinkers: D.people.length, quotes: quotes.length, glossary: D.glossary.length } };
})();
