// Practice tools. 'form' tools are data-driven (fields saved as entries), 'guided' tools are step-by-step with optional timers.
globalThis.STOA = globalThis.STOA || {};

STOA.tools = [
  { id: "control", t: "Control Sorter", mins: 3, kind: "custom", icon: "scales", lesson: "2-1",
    why: "Dump what is on your mind and sort every item: mine, partly mine, not mine. Then pick one action." },
  { id: "stop", t: "STOP Pause", mins: 1, kind: "guided", icon: "pause", lesson: "3-1",
    why: "A 30-second reset for the moment between impression and reaction.",
    steps: [
      { title: "Stop", text: "Freeze for a second. Do not speak, send or decide yet.", secs: 5 },
      { title: "Take a breath", text: "Breathe in for four, out for six. Let the shoulders drop.", secs: 15 },
      { title: "Observe", text: "What exactly happened? What story am I adding to it? Is this up to me?", secs: 10 },
      { title: "Proceed", text: "Choose one deliberate next action that fits the person you want to be.", secs: 0 }
    ] },
  { id: "cooldown", t: "Anger Cooldown", mins: 10, kind: "guided", icon: "flame", lesson: "4-3",
    why: "Seneca's remedy for anger: delay, then think. Ten minutes with a clear head.",
    steps: [
      { title: "Lower the temperature", text: "Unclench your jaw and hands. Drop your voice. Slow your walk. Anger lives in speed.", secs: 60 },
      { title: "Name it", text: "Say silently: I am angry, and it is a judgment I am making. The first flash was not my choice, the next move is.", secs: 45 },
      { title: "Facts only", text: "What did they actually do or say? Strip out the adjectives and the mind-reading.", secs: 90 },
      { title: "Intent and wisdom", text: "Was it malice or ignorance, pressure or fear? What would a calm person assume?", secs: 90 },
      { title: "Outcome", text: "What result do I actually want? Is anger the best path to it?", secs: 60 },
      { title: "Choose", text: "Respond calmly, set a boundary, or let it go. If it is serious, sleep on it.", secs: 0 }
    ] },
  { id: "retreat", t: "Five-Minute Retreat", mins: 5, kind: "guided", icon: "citadel", lesson: "3-4",
    why: "Marcus's inner citadel: step into the quiet of your own mind and set the next action.",
    steps: [
      { title: "Settle", text: "Sit comfortably. Phone away. Let your breathing find a slow rhythm.", secs: 60 },
      { title: "Watch", text: "Notice thoughts as impressions passing by. You are the one watching, not the thoughts.", secs: 90 },
      { title: "Sort", text: "Name three things that are yours to control today. Let the rest rest.", secs: 60 },
      { title: "Choose", text: "Pick the one action that matters most and imagine starting it.", secs: 45 },
      { title: "Return", text: "Take a deep breath. Carry the quiet into the next hour.", secs: 0 }
    ] },
  { id: "above", t: "View from Above", mins: 3, kind: "guided", icon: "eye", lesson: "6-4",
    why: "Marcus's perspective practice: zoom out until the problem is the right size.",
    steps: [
      { title: "Rise", text: "Picture yourself leaving the room, then the building, then the city, until you see the whole region below you.", secs: 40 },
      { title: "Watch", text: "People are coming and going: workers, families, vehicles, all busy with their own troubles and hopes.", secs: 40 },
      { title: "Find your problem", text: "Locate yourself and your problem. How big is it from here?", secs: 40 },
      { title: "Time zoom", text: "Now ten days ahead, ten months, ten years. What still matters?", secs: 40 },
      { title: "Come down", text: "Return with proportion. What is the one useful action that is yours?", secs: 0 }
    ] },
  { id: "reframe", t: "Reframe", mins: 4, kind: "form", icon: "lens", lesson: "3-2", coll: "reframes",
    why: "Separate facts from your story and find a truer, more useful reading.",
    fields: [
      { k: "event", l: "What happened? Facts only, as a camera would record it", type: "area" },
      { k: "story", l: "The story I am telling myself", hint: "Judgments, predictions, 'always', 'never'", type: "area" },
      { k: "kind", l: "That story is mostly...", type: "choice", options: ["A fact", "An interpretation", "A prediction"] },
      { k: "alt", l: "A more accurate, more useful way to see it", type: "area" },
      { k: "act", l: "One action that is mine", type: "text" }
    ] },
  { id: "premed", t: "Premeditation Planner", mins: 5, kind: "form", icon: "storm", lesson: "4-2", coll: "premeds",
    why: "Rehearse what could go wrong, plan the response, then walk in calm.",
    fields: [
      { k: "event", l: "Upcoming event", hint: "Interview, presentation, release, hard conversation...", type: "text" },
      { k: "risks", l: "Three most likely ways it could go wrong (one per line)", type: "area" },
      { k: "prevent", l: "What I will do to prevent each", type: "area" },
      { k: "respond", l: "How I will respond if it happens anyway", type: "area" },
      { k: "virtue", l: "The virtue I want to show", type: "choice", options: ["Wisdom", "Courage", "Justice", "Temperance"] }
    ] },
  { id: "decide", t: "Decision Lab", mins: 10, kind: "form", icon: "compass", lesson: "6-2", coll: "decisions", after: true,
    why: "The seven-step Stoic framework for choices that matter, with a review date.",
    fields: [
      { k: "decision", l: "The decision in one line", type: "text" },
      { k: "rev", l: "How reversible is it?", type: "choice", options: ["Easily reversible", "Costly to reverse", "Irreversible"] },
      { k: "facts", l: "Facts: what I actually know", type: "area" },
      { k: "stories", l: "Stories: what I assume or fear", type: "area" },
      { k: "mine", l: "What is up to me, and what is not", type: "area" },
      { k: "options", l: "Options (one per line)", type: "area" },
      { k: "virtues", l: "Which option is wisest, bravest, fairest and most self-controlled, and why?", type: "area" },
      { k: "worst", l: "Worst realistic outcome of my front-runner, and how I would respond", type: "area" },
      { k: "choice", l: "My decision (with the reserve clause: 'unless something prevents it')", type: "text" },
      { k: "review", l: "Review on", type: "date" }
    ] },
  { id: "setback", t: "Setback Review", mins: 4, kind: "form", icon: "anchor", lesson: "5-4", coll: "setbacks",
    why: "Four lines to learn from a failure without drowning in it.",
    fields: [
      { k: "what", l: "What happened (facts only)", type: "area" },
      { k: "mine", l: "What part was mine", type: "area" },
      { k: "change", l: "What I will do differently", type: "area" },
      { k: "keep", l: "What I keep (a strength, a lesson)", type: "area" }
    ] },
  { id: "ten", t: "Ten-Ten-Ten", mins: 3, kind: "form", icon: "eye", lesson: "6-4", coll: "tens",
    why: "Find the right size of a problem by asking how it will look in ten days, months and years.",
    fields: [
      { k: "problem", l: "The problem", type: "text" },
      { k: "d10", l: "In ten days it will matter...", type: "choice", options: ["A lot", "Somewhat", "Barely", "Not at all"] },
      { k: "m10", l: "In ten months it will matter...", type: "choice", options: ["A lot", "Somewhat", "Barely", "Not at all"] },
      { k: "y10", l: "In ten years it will matter...", type: "choice", options: ["A lot", "Somewhat", "Barely", "Not at all"] },
      { k: "act", l: "The proportionate response is...", type: "area" }
    ] },
  { id: "loss", t: "What I Could Lose", mins: 4, kind: "form", icon: "hourglass", lesson: "4-2", coll: "losses",
    why: "Negative visualization as gratitude: imagine losing something and notice its worth.",
    fields: [
      { k: "a", l: "Something I take for granted", type: "text" },
      { k: "b", l: "What it gives me every day", type: "area" },
      { k: "c", l: "How I will appreciate it, starting today", type: "text" }
    ] },
  { id: "discomfort", t: "Discomfort Tracker", mins: 5, kind: "custom", icon: "mountain", lesson: "5-2",
    why: "Train courage with small, safe hardships. Tick them off as you do them." },
  { id: "weeks", t: "Life in Weeks", mins: 3, kind: "custom", icon: "grid", lesson: "11-1",
    why: "See your life as a grid of weeks. A memento mori that is more motivating than frightening." },
  { id: "charter", t: "Your Charter", mins: 15, kind: "custom", icon: "scroll", lesson: "12-4",
    why: "Ten short questions that turn the whole course into a one-page personal code." }
];

STOA.discomfortList = [
  { id: "cold", t: "A cold shower, or 30 seconds of cold at the end" },
  { id: "nophone", t: "One hour with the phone in another room" },
  { id: "nocomplain", t: "A whole day without complaining aloud" },
  { id: "walk", t: "Walk instead of ride for a trip you would normally take" },
  { id: "noscreen", t: "One meal with no screens" },
  { id: "plain", t: "One plain meal (simple food, no extras)" },
  { id: "early", t: "Wake 30 minutes earlier and start with the hardest task" },
  { id: "call", t: "Make the call you have been avoiding" },
  { id: "nosocial", t: "A day without social media" },
  { id: "quiet", t: "Ten minutes of sitting with no input at all" },
  { id: "decline", t: "Politely decline one thing you usually say yes to" },
  { id: "hard", t: "Do one hard thing first, before your phone" }
];

STOA.charterFields = [
  { k: "who", l: "Under pressure, the person I choose to be is...", hint: "One sentence" },
  { k: "wisdom", l: "Wisdom in my life looks like...", hint: "e.g. 'I pause, check facts, then decide'" },
  { k: "courage", l: "Courage in my life looks like...", hint: "e.g. 'I say the true thing kindly'" },
  { k: "justice", l: "Justice in my life looks like...", hint: "e.g. 'I give credit and keep promises'" },
  { k: "temperance", l: "Temperance in my life looks like...", hint: "e.g. 'I act, not react'" },
  { k: "never", l: "Three things I will not do", hint: "Your non-negotiables" },
  { k: "daily", l: "My daily practices", hint: "Morning intention, pause, evening review..." },
  { k: "cato", l: "The person I keep before my eyes, and why", hint: "A mentor, historical figure, or future self" },
  { k: "enough", l: "What 'enough' means to me", hint: "Money, status, comfort" },
  { k: "purpose", l: "I use my skills to ______ for ______", hint: "Your purpose in a line" }
];

STOA.weekdayThemes = [
  { d: "Sunday", t: "Mortality and Meaning", v: "wisdom", p: "What would I do differently if I remembered my time was limited?" },
  { d: "Monday", t: "Control", v: "wisdom", p: "What is mine today, and what is not?" },
  { d: "Tuesday", t: "Perception", v: "wisdom", p: "Where might my judgment be adding to the problem?" },
  { d: "Wednesday", t: "Courage", v: "courage", p: "What small bold thing will I do today?" },
  { d: "Thursday", t: "People", v: "justice", p: "How can I be fair and kind in my conversations today?" },
  { d: "Friday", t: "Work and Prosperity", v: "temperance", p: "What is today's one most important task, done to the best of my ability?" },
  { d: "Saturday", t: "Reflection and Rest", v: "temperance", p: "What did this week teach me, and how will I rest well?" }
];
