export interface Choice { text: string; to: string; note: string; tone: "good" | "mixed" | "cost" }
export interface Scene { text: string; choices?: Choice[]; end?: { title: string; text: string } }
export interface Sim { id: string; title: string; about: string; topics: string[]; start: string; scenes: Record<string, Scene> }
export const SIMS: Sim[] = [
  { id: "never-said", title: "\"I never said that\"", about: "Your manager denies an instruction in front of the team.", topics: ["gaslighting", "manipulative-communication", "workplace-psychology"], start: "a", scenes: {
    a: { text: "On Tuesday Rohit told you to skip the security review to meet the date. On Friday the client complains. In front of six people he says, \"I'd never have agreed to that. You must have misunderstood.\" Everyone looks at you.", choices: [
      { text: "\"You did. Tuesday, by the lift. Don't put this on me.\"", to: "b", note: "It may be true. A public contradiction also threatens his image, so he's likely to fight for it instead of remembering.", tone: "mixed" },
      { text: "\"We remember it differently. Let's fix the client's issue now, and I'll follow up with you.\"", to: "c", note: "You keep your version, avoid a contest about memory and move to action.", tone: "good" },
      { text: "\"Sorry. I must have got it wrong.\"", to: "d", note: "This ends the discomfort. It also makes his version the official one.", tone: "cost" }] },
    b: { text: "The room goes quiet. \"This is exactly the attitude I mean,\" he says. The subject is now your tone. After the meeting a colleague says quietly, \"He did it to Farah too.\"", choices: [
      { text: "Send a short factual email about Tuesday and today, with next steps", to: "e", note: "A calm record moves the question from character back to facts.", tone: "good" },
      { text: "Start a group chat to compare stories about him", to: "f", note: "Support matters. A group chat can leak, and turns a pattern into a feud.", tone: "mixed" }] },
    c: { text: "The meeting moves on. In private he says, \"You know I'm under a lot of pressure. I really don't remember it like that.\" He seems tired.", choices: [
      { text: "\"I understand. From now on I'll send a two-line summary after we agree something.\"", to: "e", note: "This works whether he's forgetful, defensive or manipulative, so you don't need to know which.", tone: "good" },
      { text: "\"It's fine, forget it.\"", to: "d", note: "Kind today, and the same thing may happen next month.", tone: "cost" }] },
    d: { text: "Three weeks later it happens again, with a bigger client. This time he says, \"This keeps happening with you.\" You catch yourself wondering whether it does.", choices: [
      { text: "Write down what you remember now, with dates, and tell someone you trust", to: "e", note: "An outside view and a record are the two best supports for shaken confidence.", tone: "good" },
      { text: "Work longer hours so that nothing can go wrong", to: "g", note: "Extra effort can't solve a problem that isn't about effort.", tone: "cost" }] },
    e: { text: "", end: { title: "Back on solid ground", text: "Written summaries are now normal for you. Watch the response: someone forgetful is grateful, and someone evasive gets irritated. If the denials continue, you have dated notes for HR or a senior person you trust. You never had to prove what was in his mind." } },
    f: { text: "", end: { title: "Heat without a record", text: "You feel less alone, which counts. But a screenshot reaches Rohit, and the talk is now about the chat. Support works better one to one, and facts work better in dated notes." } },
    g: { text: "", end: { title: "The shrinking circle", text: "You're exhausted, double-checking everything and speaking less. That's how self-doubt grows. It isn't too late to write things down and bring in one other person." } } } },
  { id: "too-fast", title: "Too much, too soon", about: "A new relationship moves at a wonderful, dizzying speed.", topics: ["love-bombing", "boundaries", "attachment-styles"], start: "a", scenes: {
    a: { text: "You've had four dates in nine days with Sam. There are good-morning messages, flowers, a playlist. Tonight Sam says, \"I've never felt this. Come away with me this weekend. I've already booked it.\" You'd planned to see friends.", choices: [
      { text: "\"That's so kind. I've got plans this weekend. Could we do something on Wednesday?\"", to: "b", note: "A warm, small no. The reply will tell you more than the flowers did.", tone: "good" },
      { text: "Cancel your friends and go", to: "c", note: "It could be lovely. You've also learned nothing about how Sam handles a no.", tone: "mixed" },
      { text: "\"This is love bombing. I'm out.\"", to: "d", note: "Intensity alone isn't proof. You may be right, and you don't know yet.", tone: "mixed" }] },
    b: { text: "Sam's face falls. How does it go from here?", choices: [
      { text: "Sam says, \"I got carried away. Wednesday's great. Have fun with your friends.\"", to: "e", note: "Disappointment and respect together. That's what enthusiasm looks like.", tone: "good" },
      { text: "Sam says, \"I spent a lot on this. I thought you were different.\" Then two days of silence", to: "f", note: "The gift became a debt and the silence became a penalty.", tone: "cost" }] },
    c: { text: "The weekend is beautiful. On Sunday Sam sees a message from your friend and says, \"They don't really get us, do they?\" By the next week you've missed two more plans.", choices: [
      { text: "\"I love our time. I also need evenings with my friends. Which nights suit us both?\"", to: "b", note: "It isn't too late for a small boundary. Watch the response.", tone: "good" },
      { text: "Decide your friends can wait", to: "f", note: "Isolation rarely arrives as an order. It comes as a series of reasonable evenings.", tone: "cost" }] },
    d: { text: "", end: { title: "A label before the evidence", text: "You're entitled to end anything for any reason. If you'd like more certainty next time, try one small boundary first. Real care can go slower, and control usually can't." } },
    e: { text: "", end: { title: "Fast, and kind", text: "Some people fall quickly and mean well. The pace can now be set by both of you. Keep your friends, your sleep and your curiosity." } },
    f: { text: "", end: { title: "The price of no", text: "Affection that turns into a bill, or disappears when you have other plans, is worth taking seriously. Talk to a friend, slow down and don't chase the silence. If you ever feel afraid, contact a support service." } } } },
  { id: "closing-call", title: "Only until midnight", about: "A course salesperson has you on the phone.", topics: ["scarcity", "commitment-consistency", "deceptive-persuasion"], start: "a", scenes: {
    a: { text: "\"You told me your career matters to you, didn't you? The fee is ₹80,000, but if you join before midnight it's ₹45,000. Two seats left. I had to fight for this one.\"", choices: [
      { text: "\"What exactly happens at midnight?\"", to: "b", note: "Asking about the mechanism is the quickest test of a deadline.", tone: "good" },
      { text: "\"Okay, let me get my card.\"", to: "c", note: "Notice the parts: your own words used as a commitment, an anchor, scarcity and a favour you now owe.", tone: "cost" },
      { text: "\"You people are all scammers.\"", to: "d", note: "It ends the call. It doesn't tell you whether the course is any good.", tone: "mixed" }] },
    b: { text: "\"The system closes automatically. Honestly, if you need to think, maybe you're not serious about change.\"", choices: [
      { text: "\"Send me the price, the refund policy and the names of two past students. I'll decide on Thursday.\"", to: "e", note: "You've replaced their clock with yours, and asked for things that can be checked.", tone: "good" },
      { text: "\"I am serious!\" You pay to prove it", to: "c", note: "The challenge was to your identity. A purchase is a poor way to answer it.", tone: "cost" }] },
    c: { text: "The next morning the website says: \"Ends tonight! ₹45,000.\" There are two seats left.", choices: [
      { text: "Ask for a refund in writing today", to: "f", note: "Cooling-off rights and card protections are strongest when you act early.", tone: "good" },
      { text: "Say nothing, and tell yourself it was a good investment", to: "g", note: "That's dissonance at work: the more it cost, the better it has to be.", tone: "cost" }] },
    d: { text: "", end: { title: "Out, with less information", text: "Hanging up is always allowed. Next time a single question, such as \"Can you put that in writing?\", ends the pressure and tells you something." } },
    e: { text: "", end: { title: "Your clock, not theirs", text: "Three days later the price is the same. A real offer survives a pause. You can now judge the course by its results." } },
    f: { text: "", end: { title: "A fast repair", text: "You write one calm paragraph, attach screenshots of the \"expired\" offer and contact your bank as well. Acting quickly mattered more than spotting the trick at the time." } },
    g: { text: "", end: { title: "Defending the purchase", text: "You finish two modules and recommend it to a friend, slightly too warmly. Ask the sunk-cost question: knowing what you know now, would you buy it today?" } } } },
  { id: "the-dishes", title: "It was never about the dishes", about: "A small complaint at the end of a long day.", topics: ["conflict-resolution", "communication-patterns", "defensiveness"], start: "a", scenes: {
    a: { text: "You come home at eight. The kitchen is a mess, and your partner is on the sofa with a phone. You've both had a long day.", choices: [
      { text: "\"You never do anything around here.\"", to: "b", note: "\"Never\" is easy to disprove, so the argument will be about the word.", tone: "cost" },
      { text: "\"I'm worn out and the kitchen's getting to me. Can we do it together for ten minutes?\"", to: "c", note: "Feeling, subject, request. Hard to hear as an attack.", tone: "good" },
      { text: "Wash up loudly and say \"I'm fine\"", to: "d", note: "The message arrives, and it can be denied. Nobody can answer it.", tone: "mixed" }] },
    b: { text: "\"Never? Who did the shopping? And your mother called again.\" Three topics are now open.", choices: [
      { text: "\"That came out wrong. You did the shopping. I'm just tired. Can I start again?\"", to: "c", note: "A repair attempt. It costs a little pride and saves the evening.", tone: "good" },
      { text: "\"Don't bring my mother into this!\"", to: "e", note: "Understandable, and now it's about respect, family and last March.", tone: "cost" }] },
    c: { text: "\"Yeah. Sorry. I sat down and couldn't get up again.\" You do it together. Halfway through, your partner says, \"Actually, I feel like I only hear about it when I've failed.\"", choices: [
      { text: "\"I didn't realise. What would help?\"", to: "f", note: "The real subject has appeared. Curiosity keeps it in the room.", tone: "good" },
      { text: "\"Well, if you did it, I wouldn't have to say anything.\"", to: "e", note: "Defending yourself closes the door that just opened.", tone: "cost" }] },
    d: { text: "\"What's wrong?\" \"Nothing.\" \"Right.\" The door closes. You finish the dishes alone and feel worse.", choices: [
      { text: "Knock. \"I said I was fine and I'm not. Can I try again?\"", to: "c", note: "Correcting your own signal is rare, and it works.", tone: "good" },
      { text: "Go to bed. They should know", to: "e", note: "People close to us feel sure they're being clear. Usually they aren't.", tone: "cost" }] },
    e: { text: "", end: { title: "Two people, both sure", text: "You'll both remember tonight as the other's fault. Tomorrow, try describing the loop instead of the culprit: \"I complain, you defend, I get louder. Can we do it differently?\"" } },
    f: { text: "", end: { title: "The conversation under the conversation", text: "It was about being noticed. You agree on two evenings each, and on saying thank you more often. Couples don't avoid conflict. They get good at coming back." } } } },
  { id: "the-quiet-room", title: "The quiet room", about: "Everyone agrees in the meeting. You have a doubt.", topics: ["conformity", "workplace-psychology", "authority-obedience"], start: "a", scenes: {
    a: { text: "The head of product says, \"So we're all happy to launch on Friday?\" Heads nod. You think the refund path has never been tested.", choices: [
      { text: "Say nothing and message a colleague afterwards", to: "b", note: "The group has just lost the one piece of data it needed.", tone: "cost" },
      { text: "\"This is a mistake and I said so last month.\"", to: "c", note: "Useful content in a package that people will want to reject.", tone: "mixed" },
      { text: "\"One question before we decide. Has anyone tested refunds end to end?\"", to: "d", note: "A specific question gives others a safe way to join in.", tone: "good" }] },
    b: { text: "Your colleague replies: \"I thought the same! I assumed someone had checked.\" It's four o'clock on Wednesday.", choices: [
      { text: "Message the group: \"Two of us noticed we haven't tested refunds. Can we take 30 minutes tomorrow?\"", to: "e", note: "Late is better than Friday, and \"two of us\" is stronger than \"I\".", tone: "good" },
      { text: "Hope it's fine", to: "f", note: "Each of you is waiting for the other. That's diffusion of responsibility.", tone: "cost" }] },
    c: { text: "\"We can't keep going over this,\" she says. People study their laptops.", choices: [
      { text: "\"Fair. Can I show one case? If refunds work, I'm happy to launch.\"", to: "e", note: "You've turned an opinion into a test, with a condition for changing your mind.", tone: "good" },
      { text: "Fold your arms and wait to be proved right", to: "f", note: "Being right on Saturday helps nobody.", tone: "cost" }] },
    d: { text: "Silence. Then the tester says, \"Actually, no. I wondered about that.\" Two more people nod.", choices: [
      { text: "\"Shall we test it tomorrow morning and decide at noon?\"", to: "e", note: "A small, concrete next step makes the right choice easy.", tone: "good" }] },
    e: { text: "", end: { title: "One voice was enough", text: "The test finds a double refund. The launch moves to Monday and nobody remembers the delay. Next time, ask for risks before you ask for agreement." } },
    f: { text: "", end: { title: "Everyone knew", text: "On Saturday three people say they had a feeling. In the review, look past the missing test and ask why speaking felt expensive." } } } },
];
/** Judgement practice: is it a harmful pattern, ordinary friction, or too little to say? */
export const SPOT: { text: string; answer: "ordinary" | "concerning" | "unclear"; why: string; topic: string }[] = [
  { text: "After an argument, your friend says, \"I need a day to cool off. I'll ring you tomorrow.\" She does.", answer: "ordinary", why: "A stated pause with a return time, and she kept it.", topic: "silent-treatment" },
  { text: "Your partner checks your location through the day and is angry for hours if you don't answer within ten minutes.", answer: "concerning", why: "Monitoring plus punishment is a control pattern, whatever reason is given.", topic: "coercive-control" },
  { text: "Your brother remembers the holiday quarrel differently and says, \"That's honestly not how I remember it.\"", answer: "ordinary", why: "Honest memories differ. He's describing his own, not attacking your ability to remember.", topic: "gaslighting" },
  { text: "Someone you met last week hasn't replied for two days.", answer: "unclear", why: "Busy, unsure, ill or uninterested. There isn't enough to say.", topic: "ghosting" },
  { text: "Each time you say no, your mother goes silent for a week and relatives ring to say you've hurt her.", answer: "concerning", why: "The repeated punishment and recruiting others make it a pattern of pressure.", topic: "guilt-tripping" },
  { text: "Your manager says, \"The report was late, and it caused a problem for the client. What happened?\"", answer: "ordinary", why: "Specific, factual and open to an answer. Uncomfortable isn't the same as abusive.", topic: "psychological-intimidation" },
  { text: "A new date gives you an expensive watch on the second meeting.", answer: "unclear", why: "Unusual, and not proof of anything. See what happens when you decline it or slow down.", topic: "love-bombing" },
  { text: "\"If you tell anyone about this investment, the opportunity's gone. Even your wife will only worry.\"", answer: "concerning", why: "Secrecy that cuts you off from the people who'd check is a strong warning.", topic: "exploitation-of-trust" },
  { text: "Your flatmate snaps at you, then says, \"Sorry, terrible day. That wasn't about you.\"", answer: "ordinary", why: "A lapse followed by ownership and repair.", topic: "hurting-loved-ones" },
  { text: "A colleague tells you in confidence that a third colleague has been criticising you.", answer: "unclear", why: "It could be a kind warning or stirring. Ask the third person directly.", topic: "triangulation" },
  { text: "Your boss praises you warmly on Monday, humiliates you on Wednesday and says you're too sensitive on Friday. It's been like this for months.", answer: "concerning", why: "Unpredictable reward and punishment, plus blaming your reaction, repeated over months.", topic: "intermittent-reinforcement" },
  { text: "Your partner cries when you say you're thinking of taking a job in another city.", answer: "ordinary", why: "Sadness at possible loss is honest. It would become pressure if you weren't free to decide.", topic: "emotional-manipulation" },
];
