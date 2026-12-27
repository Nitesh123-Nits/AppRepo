import type { ArtKind } from "@/lib/art";
export type Accent = "gold" | "violet" | "crimson" | "blue";
export interface Category { slug: string; title: string; short: string; accent: Accent; art: ArtKind; blurb: string; intro: string }

export const CATEGORIES: Category[] = [
  { slug: "human", title: "Human Psychology", short: "Human behaviour", accent: "gold", art: "profile", blurb: "Why people lie, get jealous, seek approval and hurt those they love.", intro: "Most puzzling behaviour makes sense once you can see what it protects. These pages take the questions people actually ask about each other, and answer them with mechanisms and evidence." },
  { slug: "dark", title: "Dark Psychology", short: "Dark psychology", accent: "crimson", art: "eclipse", blurb: "Manipulation, coercion and exploitation, explained so you can recognise them.", intro: "This section explains how manipulation and control work, so that you can recognise them, protect yourself and support others. Each page also shows how to tell a harmful pattern from ordinary conflict, because a wrong accusation does damage too." },
  { slug: "behavioral", title: "Behavioral Psychology", short: "Behaviour", accent: "gold", art: "pendulum", blurb: "How consequences, cues and repetition shape what we do.", intro: "Behaviour follows cues and consequences more closely than intentions. Learn how habits are built, why some rewards backfire and what groups do to individuals." },
  { slug: "cognitive", title: "Cognitive Psychology", short: "Thinking", accent: "blue", art: "spiral", blurb: "Attention, memory, judgement and the limits of all three.", intro: "The mind selects, compresses and guesses. That's how it copes with the world, and also how it gets things wrong in predictable ways." },
  { slug: "social", title: "Social Psychology", short: "Social psychology", accent: "violet", art: "circles", blurb: "Conformity, status, trust and what happens between people.", intro: "Other people change what we see, say and do, often without anyone noticing. These topics run from a first impression to the way whole groups go wrong." },
  { slug: "emotional-intelligence", title: "Emotional Intelligence", short: "Emotions", accent: "violet", art: "ripples", blurb: "Naming, understanding and working with feelings.", intro: "Emotions are information that arrives quickly. The skill lies in reading them accurately, in yourself and others, before deciding what to do." },
  { slug: "body-language", title: "Body Language", short: "Body language", accent: "gold", art: "bust", blurb: "What nonverbal cues can tell you, and what they can't.", intro: "Body language depends on context. No single cue reveals lying, personality or hidden intentions. Read this section to become a better observer and a more careful one." },
  { slug: "persuasion", title: "Persuasion & Influence", short: "Influence & persuasion", accent: "gold", art: "lens", blurb: "Framing, anchoring, scarcity and fair ways to change a mind.", intro: "Influence is everywhere, and most of it is legitimate. Each page covers how a principle works, where it's fair to use, where it stops working and how to spot its misuse." },
  { slug: "manipulation", title: "Manipulation & Deception", short: "Manipulation", accent: "crimson", art: "strings", blurb: "How influence turns into control, and how lies succeed.", intro: "Persuasion still works when you can see it. Manipulation needs you not to. These topics explain the difference." },
  { slug: "personality", title: "Personality Psychology", short: "Personality", accent: "violet", art: "rose", blurb: "Traits, types and why people differ.", intro: "Personality is a set of tendencies, not a box. Here's what the evidence supports about traits, and what it doesn't support about types." },
  { slug: "relationships", title: "Relationship Psychology", short: "Relationships", accent: "crimson", art: "rings", blurb: "Attachment, intimacy, conflict and endings.", intro: "Closeness brings out our oldest strategies. These pages cover how bonds form, how they're repaired and how they end. Many include a short reflection exercise." },
  { slug: "mind-games", title: "Mind Games & Social Dynamics", short: "Mind games", accent: "crimson", art: "moire", blurb: "Hot and cold, silence, rivalry and unspoken rules.", intro: "Some games are deliberate. Many are habits nobody chose. Naming the pattern is usually enough to stop playing." },
  { slug: "biases", title: "Psychological Biases", short: "Biases", accent: "blue", art: "hering", blurb: "Predictable errors, and when shortcuts work well.", intro: "The two horizontal lines in this drawing are perfectly straight. Knowing that doesn't make them look straight, and biases behave the same way." },
  { slug: "neuroscience", title: "Neuroscience & The Brain", short: "Brain & cognition", accent: "blue", art: "folds", blurb: "Memory, stress, reward, sleep and perception.", intro: "Brain science explains a lot and is often oversold. We separate what's established from vivid phrases such as \"amygdala hijack\" and \"dopamine detox\"." },
  { slug: "self", title: "Self-Awareness & Personal Growth", short: "Self", accent: "violet", art: "eye", blurb: "Seeing yourself accurately and changing on purpose.", intro: "Growth starts with an accurate picture. These topics favour methods that have been tested over ones that merely sound inspiring." },
];
export const CAT = Object.fromEntries(CATEGORIES.map((c) => [c.slug, c])) as Record<string, Category>;
export const catHref = (slug: string) => `/category/${slug}/`;
export const topicHref = (slug: string) => `/topic/${slug}/`;
export const caseHref = (slug: string) => `/cases/${slug}/`;

export const NAV: { href: string; label: string; short?: string }[] = [
  { href: "/", label: "Home" },
  { href: "/library/", label: "Psychology library", short: "Library" },
  { href: catHref("dark"), label: "Dark psychology", short: "Dark" },
  { href: catHref("human"), label: "Human behaviour", short: "Behaviour" },
  { href: catHref("social"), label: "Social psychology", short: "Social" },
  { href: catHref("persuasion"), label: "Influence & persuasion", short: "Influence" },
  { href: catHref("body-language"), label: "Body language" },
  { href: catHref("neuroscience"), label: "Brain & cognition", short: "Brain" },
  { href: catHref("relationships"), label: "Relationships" },
  { href: "/cases/", label: "Case studies", short: "Cases" },
  { href: "/lab/", label: "Interactive tests", short: "Tests" },
  { href: "/books/", label: "Books & research", short: "Books" },
];
