// Mini-IPIP (Donnellan et al., 2006). Items come from the public-domain International Personality Item Pool.
export const FACTORS = {
  E: { name: "Extraversion", low: "Quiet company, depth and time to think suit you. You may be overlooked in fast group talk.", mid: "You can enjoy a crowd and an empty evening. The setting decides a lot.", high: "You draw energy from people and activity. Watch for talking before others have finished thinking." },
  A: { name: "Agreeableness", low: "You're direct and comfortable with disagreement. Some people may read that as not caring.", mid: "You balance kindness with your own interests.", high: "You notice and care about feelings. Check that you also ask for what you need." },
  C: { name: "Conscientiousness", low: "You're flexible and spontaneous. Outside structure such as reminders and deadlines helps.", mid: "You're organised where it matters to you.", high: "You're orderly and reliable. Rest and imperfection may need planning too." },
  N: { name: "Emotional sensitivity", low: "You tend to stay steady under pressure. Others may need more reassurance than you'd guess.", mid: "You have ups and downs in the ordinary range.", high: "You feel stress and mood strongly and may notice problems early. Sleep and recovery make a big difference." },
  O: { name: "Openness and imagination", low: "You prefer the concrete and proven. You help ideas survive contact with reality.", mid: "You like new ideas that have a use.", high: "You enjoy ideas, images and possibilities. Finishing may be harder than starting." },
} as const;
export type Factor = keyof typeof FACTORS;
export const MINI_IPIP: { f: Factor; text: string; rev?: boolean }[] = [
  { f: "E", text: "I am the life of the party." }, { f: "A", text: "I sympathise with others' feelings." }, { f: "C", text: "I get chores done right away." }, { f: "N", text: "I have frequent mood swings." }, { f: "O", text: "I have a vivid imagination." },
  { f: "E", text: "I don't talk a lot.", rev: true }, { f: "A", text: "I am not interested in other people's problems.", rev: true }, { f: "C", text: "I often forget to put things back in their proper place.", rev: true }, { f: "N", text: "I am relaxed most of the time.", rev: true }, { f: "O", text: "I am not interested in abstract ideas.", rev: true },
  { f: "E", text: "I talk to a lot of different people at parties." }, { f: "A", text: "I feel others' emotions." }, { f: "C", text: "I like order." }, { f: "N", text: "I get upset easily." }, { f: "O", text: "I have difficulty understanding abstract ideas.", rev: true },
  { f: "E", text: "I keep in the background.", rev: true }, { f: "A", text: "I am not really interested in others.", rev: true }, { f: "C", text: "I make a mess of things.", rev: true }, { f: "N", text: "I seldom feel blue.", rev: true }, { f: "O", text: "I do not have a good imagination.", rev: true },
];
// Our own reflection prompts, arranged by the four-branch ability model. Not a validated test, and labelled that way in the interface.
export const EI_AREAS = {
  notice: { name: "Noticing", tip: "Three times tomorrow, name what you feel in one precise word.", topic: "self-awareness" },
  understand: { name: "Understanding", tip: "After the next tense moment, write what each person was probably feeling, and why.", topic: "empathy" },
  manage: { name: "Managing", tip: "Choose one calming action in advance, such as a slow breath out or a short walk, and use it once this week.", topic: "emotional-regulation" },
  connect: { name: "Connecting", tip: "In your next conversation, say back what you heard before you offer an opinion.", topic: "communication-patterns" },
} as const;
export type EiArea = keyof typeof EI_AREAS;
export const EI_ITEMS: { f: EiArea; text: string; rev?: boolean }[] = [
  { f: "notice", text: "I can usually say what I'm feeling in a specific word." }, { f: "understand", text: "I can explain why I reacted the way I did." }, { f: "manage", text: "When I'm angry, I can wait before I reply." }, { f: "connect", text: "People come to me when something is wrong." },
  { f: "notice", text: "I notice tension in my body before I notice my mood." }, { f: "understand", text: "I consider several reasons for someone's behaviour." }, { f: "manage", text: "A small setback often ruins my whole day.", rev: true }, { f: "connect", text: "I ask questions before I give advice." },
  { f: "notice", text: "Others see that I'm upset before I do.", rev: true }, { f: "understand", text: "I understand that people can feel two opposite things at once." }, { f: "manage", text: "I can calm myself without pushing feelings away." }, { f: "connect", text: "After an argument, I'm willing to make the first move." },
  { f: "notice", text: "I pick up on changes in the mood of a room." }, { f: "understand", text: "Other people's reactions often make no sense to me.", rev: true }, { f: "manage", text: "I have more than one way to handle stress." }, { f: "connect", text: "I find it hard to say sorry without explaining myself.", rev: true },
];
