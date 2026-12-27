export const LABS = [
  { id: "bias", title: "Six bias challenges", kind: "Experiments", min: 6, text: "Framing, anchoring, base rates and other classic problems. See which ones catch you." },
  { id: "decisions", title: "Decision experiments", kind: "Experiments", min: 5, text: "Split money with strangers, trust a partner for ten rounds and decide which bets you'd take." },
  { id: "memory", title: "Can you trust your memory?", kind: "Experiments", min: 2, text: "Fifteen words, a blank page and a surprise." },
  { id: "stroop", title: "Word against ink", kind: "Experiments", min: 1, text: "Measure how much an unwanted habit slows you down." },
  { id: "scenarios", title: "Five conversations", kind: "Situations", min: 8, text: "Choose what to say to a manager, a partner and a salesperson, and see where it goes." },
  { id: "spot", title: "Pattern or bad day?", kind: "Situations", min: 4, text: "Tell harmful patterns from ordinary friction, and notice when you can't know." },
  { id: "observe", title: "Observation practice", kind: "Situations", min: 5, text: "An adjustable figure and six exercises for watching people fairly." },
  { id: "big-five", title: "Big Five questionnaire", kind: "Self-reflection", min: 4, text: "Twenty statements from a published, public-domain scale." },
  { id: "emotional", title: "Emotional skills reflection", kind: "Self-reflection", min: 4, text: "Sixteen prompts that end with one thing to practise." },
  { id: "quiz", title: "Knowledge quiz", kind: "Learning", min: 4, text: "Ten questions, with an explanation after each." },
  { id: "evidence", title: "Weigh the evidence", kind: "Learning", min: 4, text: "Is the claim well supported, debated or weak? Harder than it sounds." },
  { id: "cards", title: "Learning cards", kind: "Learning", min: 5, text: "484 mechanisms, timed so that you meet each again just before you'd forget it." },
] as const;
export type LabId = (typeof LABS)[number]["id"];
