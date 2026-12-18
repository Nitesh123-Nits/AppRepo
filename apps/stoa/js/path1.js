// Stoa course, modules 1-4. Passages are paraphrased in plain English; refs say where to read the original.
globalThis.STOA = globalThis.STOA || {};
STOA.pathA = [
{
  id: "foundations", n: 1, title: "The Foundations", tag: "What Stoicism really is", art: "porch",
  blurb: "Where Stoicism came from, what 'power' means to a Stoic, and the four virtues that everything else grows from.",
  lessons: [
    { id: "1-1", t: "The Painted Porch",
      idea: "Stoicism began with a shipwreck and a bookshop, and grew into the toughest practical philosophy of the ancient world.",
      body: [
        "Around 300 BCE a merchant from Cyprus named Zeno of Citium lost his cargo in a shipwreck near Athens. As later biographers tell it, he wandered into a bookseller's shop, read about Socrates, and asked where he could find a man like that. He ended up teaching beneath the Stoa Poikile, the 'Painted Porch', a public colonnade in the middle of Athens. His students became known as Stoics: the people of the porch.",
        "The school lasted about five hundred years and travelled from Athens to Rome. Its three best-known Roman voices lived completely different lives. Seneca was a statesman and one of the richest men in Rome. Epictetus was born enslaved and became a teacher whose students included the powerful. Marcus Aurelius was the emperor, writing private notes to himself in army camps. A minister, a slave and an emperor, one philosophy. That range is the strongest evidence that it works whatever hand you are dealt.",
        "It was never meant as a lecture course. The Stoics called philosophy an art of living, a training like athletics or medicine. That is why every lesson in this app ends with something to do, not just something to read."
      ],
      do: "Write down one area where events currently push you around: work, money, people, health, or your own habits. You will come back to it in Module 2.",
      ask: "If everything I own were lost tomorrow, which of my strengths would still be with me?",
      q: { t: "My voyage went well on the day I was shipwrecked.", by: "Zeno of Citium (as reported)", ref: "Diogenes Laertius, Lives, Book 7" } },
    { id: "1-2", t: "What Stoic Power Really Means",
      idea: "Stoic power is not control over other people. It is a mind that cannot be knocked off its course.",
      body: [
        "Most people chase power as dominance: money, rank, the ability to make things go their way. The Stoics spotted the flaw. All of that depends on things that can be taken away or that you never fully control: markets, bosses, moods, luck. Power that someone else can cancel with one decision is borrowed power.",
        "Stoic power is built from the inside. It is judgment that stays clear under pressure, courage to act while afraid, command over your appetites and your temper, fairness in how you deal with people, and a calm that makes you the steadiest person in the room. This is how Marcus could rule an empire without being ruled by it. The practical by-products are real: better decisions, trust, resilience, and opportunities that come to people who are dependable. But they are by-products. If you practise Stoicism in order to dominate others, you have misread it.",
        "Stay sceptical in both directions. It is not a magic spell for success, and it is not passive acceptance of a bad deal. It is a training regime, and like the gym it works slowly at first and then obviously."
      ],
      do: "Complete one sentence: 'Under pressure, the person I want to be is ______.' You will turn it into your personal charter in Module 12.",
      ask: "Whose approval or permission is my current sense of power waiting on?",
      q: { t: "Whoever can give you or deny you the things you want or fear is your master. If you want to be free, do not set your heart on what depends on others.", by: "Epictetus", ref: "Enchiridion 14" } },
    { id: "1-3", t: "The Stoic Map",
      idea: "Stoicism has three parts: how to think, how the world works, and how to live. Living well is the point.",
      body: [
        "The Stoics compared philosophy to an orchard. Logic is the fence: clear thinking, spotting bad arguments and false impressions. Physics is the soil and the trees: the universe is an ordered, interconnected whole (the logos), you are a small part of it, and events come from causes, not from spite. Ethics is the fruit: how to act.",
        "The ethical claim is the radical one. The only thing that is truly good is virtue, and the only thing truly bad is vice. Everything else, including health, wealth, reputation and even life, is a 'preferred indifferent'. They are worth pursuing sensibly but not worth betraying yourself for. Stoicism does not say wealth is worthless. It says wealth does not decide whether your life is good. Your character does, and nobody can take your character without your consent. That is where a Stoic gets leverage.",
        "There are four virtues. Wisdom: see things as they are and choose well. Courage: do what is right despite fear, effort or cost. Justice: give each person their due and act for the common good. Temperance: command your desires and impulses. Think of them as four stats you can level up every single day."
      ],
      do: "Pick the virtue you feel weakest in today. Write one concrete act that would train it before bedtime.",
      ask: "When did I last trade a virtue for a preferred indifferent, such as comfort, approval or money?",
      q: { t: "Very little is needed to make a happy life. It is all within yourself, in your way of thinking.", by: "Marcus Aurelius", ref: "Meditations 7.67" } },
    { id: "1-4", t: "Four Myths About Stoics",
      idea: "A Stoic is not a stone. The aim is not to feel nothing, but to be ruled by judgment instead of impulse.",
      body: [
        "Myth one: Stoics suppress emotion. In fact they separated destructive passions (rage, panic, envy, craving) from good emotions: joy, careful caution and rational wishing. They felt the first jolt of feeling like anyone else. Seneca admits tears at a loss are natural and only warns against being swamped by them. The work starts after the first reaction, not by pretending it did not happen.",
        "Myth two: Stoics are passive. They were statesmen, soldiers, teachers and reformers. Accept what has already happened, and act with full force on what is yours to do. Cato stood against tyranny. Marcus ran wars and plague years. Epictetus taught that serving others is part of human nature.",
        "Myth three: they were cold loners. They were deeply social: we are made to cooperate, like feet and hands, said Marcus. Many were wealthy and enjoyed good lives; they simply refused to be owned by them. Myth four: it is a trick to win. It is a philosophy of character. Wins follow, but if they are the only reason you practise, the practice will collapse the first time you lose."
      ],
      do: "Name one belief about Stoicism you held before today that you now doubt.",
      ask: "Where have I mistaken numbness for strength?",
      q: { t: "We were made to work together, like feet, hands, eyelids, and the rows of upper and lower teeth.", by: "Marcus Aurelius", ref: "Meditations 2.1" } }
  ]
},
{
  id: "control", n: 2, title: "The Dichotomy of Control", tag: "Spend effort only where it counts", art: "control",
  blurb: "The single most useful Stoic tool: sorting the world into what is yours and what is not, then acting accordingly.",
  lessons: [
    { id: "2-1", t: "What Is Up To Us",
      idea: "Sort everything into what you control and what you do not, and spend your effort only on the first list.",
      body: [
        "Epictetus opens his handbook with the line that holds the whole system up: some things are up to us and some are not. Up to us are our judgments, intentions, desires and choices; in short, what we do. Not up to us are our body (health can be taken), possessions, reputation, other people's actions, and outcomes: the weather, the market, the hiring decision, whether the deploy passes.",
        "Anxiety almost always comes from investing emotional energy in the second list as if it belonged to the first. Rewrite the demand. Instead of 'they must hire me', try 'I will prepare thoroughly and answer honestly.' Your inner life now stands on something nobody can take away.",
        "This does not mean ignoring outcomes. You still plan for them and care about them. You just stop staking your worth on them. And the line is not always crisp: many things are partly yours (your health: habits yes, genetics no). The sharper question is always: 'What part of this is mine?'"
      ],
      do: "Take today's biggest worry. Write two lists: fully mine, not mine. Circle one next action from the first. The Control Sorter in Practice does this in a minute.",
      ask: "Which 'not mine' item have I been trying hardest to control, and what has it cost me?",
      q: { t: "Some things are up to us and some are not. Our judgments, impulses, desires and aversions are up to us. Our body, possessions, reputation and positions are not.", by: "Epictetus", ref: "Enchiridion 1" } },
    { id: "2-2", t: "The Archer: Goals, Not Outcomes",
      idea: "Aim like an archer: do everything right to hit the target, and accept the arrow once it has left the bow.",
      body: [
        "A Stoic image preserved by Cicero compares life to archery. The archer does everything in their power: stance, aim, breath, release. Hitting the target is what they want, but once the arrow flies, wind and chance take over. The skill lies in the shot, not in the landing. Apply it to an interview, a product launch, a salary negotiation, a design review.",
        "Split every goal into its process (mine) and its result (not mine), and judge yourself by the process. This also happens to be better performance psychology: people fixated on results tend to tighten up, while people focused on execution settle into the work. And you can win at the process every single day, even when results lag.",
        "Build an internal scorecard. Define a good day by inputs you control: hours of focused work, practice reps, honest conversations, calls made. Review the inputs weekly. If results do not follow, adjust the aim, never your self-respect."
      ],
      do: "Pick one live goal and write its process version in one line, for example: 'This week: send 5 tailored applications and do 2 mock interviews.'",
      ask: "If I executed perfectly and still lost, could I respect my effort? If not, my aim is attached to the wrong thing.",
      q: { t: "An archer does everything he can to shoot straight. Hitting the mark is what he would prefer, but the hit itself is not entirely in his power.", by: "Stoic image preserved by Cicero", ref: "On Ends (De Finibus) 3" } },
    { id: "2-3", t: "The Reserve Clause",
      idea: "Add 'if nothing prevents it' to every plan. You act at full strength, but your peace does not depend on the plan surviving.",
      body: [
        "Seneca and later Stoics described a mental habit now called the reserve clause. You say, 'I will sail, unless something prevents me.' It is not hedging or half-effort. You commit completely, and you also accept in advance that the plan is one of the possible futures, not the only one. When it breaks, you are disappointed but not thrown.",
        "Engineers already think this way about systems: expect timeouts, retries and rollbacks. You would not ship without a rollback plan, so do not enter a meeting, a negotiation or a trip without an emotional rollback plan either.",
        "This turns disruption into information. The meeting is cancelled, the deployment fails, the offer falls through. None of it is an insult from the universe. It is a new input. Your next question is not 'why me' but 'what now'."
      ],
      do: "Take three plans you have today. Silently add '...unless something prevents it' to each. Notice how the first interruption of the day feels.",
      ask: "Which of my plans am I treating as guaranteed?",
      q: { t: "The wise person says: I will do this, unless something intervenes.", by: "Seneca", ref: "On Tranquillity of Mind; On Benefits 4" } },
    { id: "2-4", t: "The Obstacle Is the Way",
      idea: "What blocks your path becomes the path. Every difficulty is material for practising a virtue.",
      body: [
        "Marcus Aurelius says the impediment to action advances action: what stands in the way becomes the way. A fire is not stopped by what you throw at it. It uses it as fuel.",
        "The practical shift is a different question. Instead of 'why is this happening to me', ask 'which virtue does this call for?' A delayed promotion calls for patience and craft. A difficult colleague calls for justice and self-command. A production outage calls for clarity under pressure. Same event, but now you have a job to do with it.",
        "This is not toxic positivity. Some things are bad and it is fine to grieve them. The Stoic claim is narrower and more useful: whatever happens, your response is the one part that is truly yours, and it can be excellent."
      ],
      do: "Take a current obstacle and write: 'This gives me a chance to practise ______. My first move is ______.'",
      ask: "What would change if I treated my biggest problem as training equipment?",
      q: { t: "The impediment to action advances action. What stands in the way becomes the way.", by: "Marcus Aurelius", ref: "Meditations 5.20" } }
  ]
},
{
  id: "mind", n: 3, title: "Mastering the Mind", tag: "Impressions, judgments, attention", art: "mind",
  blurb: "How events turn into suffering, and the small mental habits that stop that from happening.",
  lessons: [
    { id: "3-1", t: "Impressions and the Pause",
      idea: "Between what happens and how you respond there is a gap. The Stoics trained to widen it.",
      body: [
        "Everything starts with an impression: an email from your manager, a car cutting you off. It arrives on its own. Then comes assent, your mind's yes or no. 'This is terrible.' 'This is an insult.' The sting lives in that assent. Epictetus advised greeting every harsh impression with: 'You are just an impression, not the thing itself.' Then test it against the rule: is this up to me?",
        "Seneca adds an important detail. The first movements, such as a flinch, a blush, a spike of fear, are reflexes, not choices and not failures. You are not blamed for them. Wisdom is in what you do with the next second.",
        "Try STOP. Stop. Take a breath. Observe: what happened, and what story am I adding? Proceed with one deliberate choice. It takes ten seconds. Practise on trivial irritations (traffic, slow Wi-Fi, a long queue) so that the habit already exists when something big arrives."
      ],
      do: "Run STOP three times today, on small annoyances only. Count them in the Today screen's evening review.",
      ask: "What is the story I add most often between an event and my reaction?",
      q: { t: "Practise saying to every harsh impression: you are only an impression, and not at all what you appear to be. Then test it by your rules, above all: is it up to me?", by: "Epictetus", ref: "Enchiridion 1" } },
    { id: "3-2", t: "It Is Not Things, It Is Judgments",
      idea: "People are disturbed not by events but by their judgments about events. Edit the judgment and the disturbance changes.",
      body: [
        "Epictetus puts it bluntly: it is not things that upset us but our opinions about them. Take a colleague saying 'this code is sloppy'. One person hears an attack, one hears data, one hears a joke. The words are identical. What differs is the judgment attached.",
        "Learn to spot judgments by their evaluative words: 'disaster', 'humiliating', 'always', 'never', 'should'. Translate them into plain facts: 'On Tuesday my manager said X.' Then keep three things apart: the facts, your interpretation, and your prediction. Most suffering lives in the last two.",
        "Modern cognitive therapy rests on the same insight. Albert Ellis and Aaron Beck both credited the Stoics as inspiration. That does not make Stoicism therapy, but it does mean the method has been tested well outside the ancient world."
      ],
      do: "Use the Reframe tool in Practice on one thing that is bothering you: facts, my story, a more accurate story.",
      ask: "Which word in my own description of this problem is doing the most damage?",
      q: { t: "If you are distressed by something external, the pain is not due to the thing itself but to your estimate of it, and this you have the power to revoke at any moment.", by: "Marcus Aurelius", ref: "Meditations 8.47" } },
    { id: "3-3", t: "See Things As They Are",
      idea: "Describe events in plain, neutral terms to strip away fear, envy and inflated value.",
      body: [
        "Marcus trained himself to describe things without decoration. A fine roast is the dead body of a bird or a fish. An expensive wine is fermented grape juice. A royal purple robe is sheep's wool dyed with shellfish blood. The point is not to become cynical about everything. It is to cut the false glamour from things that have too much power over you: status symbols, luxury, other people's lives on a screen.",
        "It works on fear too. 'My career is over' becomes 'I was not selected for one role'. 'Everyone saw me fail' becomes 'Eight people watched a presentation that had a weak ending'. Neutral description shrinks the monster to its true size.",
        "A companion habit: shrink the frame. Marcus warns against imagining your whole life at once and all the troubles that might come. Ask instead: what is the single thing in front of me now, and can I handle that? Usually you can."
      ],
      do: "Describe your biggest worry in two neutral sentences, as a reporter would: only what a camera would record.",
      ask: "What am I treating as impressive or terrifying mainly because of how I have dressed it up?",
      q: { t: "Do not let your mind take in the whole of your life at once, picturing every trouble that could come. Ask yourself, with each thing at hand, what in it is unbearable.", by: "Marcus Aurelius", ref: "Meditations 8.36" } },
    { id: "3-4", t: "Attention and the Inner Citadel",
      idea: "Attention is the master skill. Guard it, and you always have a place nobody can invade.",
      body: [
        "The Greek word is prosoche: continuous, deliberate attention to your own mind and actions. If your attention is hijacked, your judgment is too. Every notification, feed and ping is a small request to take over your steering wheel.",
        "Marcus wrote that people seek retreats in the countryside, by the sea, in the mountains, but you can retreat into your own mind at any hour, and nowhere is quieter. He called a mind free of passions a citadel: a fortress that cannot be breached because nothing external is inside it.",
        "Make it concrete. Set an attention budget: one unbroken hour of deep work with your phone in another room. Make a five-minute retreat: sit, breathe slowly, name three things that are yours to control today, and pick the next action. Protect the first and last hour of the day from screens."
      ],
      do: "Do one five-minute retreat today and one phone-free hour. Write down how each felt.",
      ask: "What is the single biggest drain on my attention, and what small barrier could I put in front of it?",
      q: { t: "Nowhere can a person find a quieter or more untroubled retreat than in their own soul.", by: "Marcus Aurelius", ref: "Meditations 4.3" } }
  ]
},
{
  id: "emotions", n: 4, title: "Emotional Strength", tag: "Fear, anger, loss and setbacks", art: "emotions",
  blurb: "Practical Stoic methods for anxiety, anger, grief and failure, without pretending to feel nothing.",
  lessons: [
    { id: "4-1", t: "Fear and Anxiety",
      idea: "We suffer more in imagination than in reality. Bring the scene back to what is actually happening.",
      body: [
        "Seneca wrote to his friend Lucilius that many of our troubles are anticipated ones that never arrive, yet we pay for them in advance. Anxiety is rehearsing disasters with unearned certainty. The mind runs a movie, the body responds as if it were real.",
        "Interrupt it with three questions. Is this happening now, or am I predicting? What is the actual evidence? If it did happen, could I still act well? Then name it, size it, plan it: name the fear in one sentence, size it honestly (likely, unlikely, impossible; bearable or not), and write one action that reduces the risk or prepares your response.",
        "Courage does not mean the absence of fear. It means acting with fear present. If anxiety is persistent, disabling, or affecting your sleep and health, treat that as a signal to talk to a professional. Stoic practice is a strong complement to that help, not a replacement for it."
      ],
      do: "Write your top worry in one sentence. Then: likelihood, worst bearable outcome, one preparatory action. Do the action today.",
      ask: "If I knew this fear would never come true, what would I be doing differently right now?",
      q: { t: "We suffer more often in imagination than in reality.", by: "Seneca", ref: "Letters to Lucilius 13" } },
    { id: "4-2", t: "Negative Visualization",
      idea: "Rehearse what could go wrong so that nothing can truly ambush you, then walk in calm.",
      body: [
        "The Stoics called it premeditatio malorum, the premeditation of troubles. Each morning Marcus reminded himself he would meet difficult people. Seneca advised thinking through hardships ahead of time so that they land softer. Nothing should be sudden to a prepared mind. Engineers will recognise it as the pre-mortem.",
        "The method has four steps. Pick an upcoming event. List the three most likely ways it can go wrong. For each, write what you could do to prevent it and how you would respond if it happened anyway. Then relax: you have done your part.",
        "There is a second use: imagine losing what you have. A job, a person, your health, a skill. This is not gloom. It makes you notice what you were treating as furniture. The people who do this practice most report not less joy but more attention to what they have."
      ],
      do: "Open the Premeditation planner in Practice and run it on your next important event.",
      ask: "What am I currently taking completely for granted?",
      q: { t: "Rehearse in advance whatever may happen, so that nothing is new to you when it comes.", by: "Seneca", ref: "Letters to Lucilius 91" } },
    { id: "4-3", t: "Anger",
      idea: "Anger is a brief madness. Delay is the strongest remedy, and calm firmness works better than rage.",
      body: [
        "Seneca devoted a whole book to anger. His view: it promises strength and delivers the opposite. It clouds judgment, damages relationships and rarely fixes the problem that triggered it. He saw that you cannot argue a person out of the first flash, but you can refuse to act on it.",
        "Delay is the main tool. Catch the earliest bodily sign (heat, clenched jaw, faster speech). Lower your voice and slow your walk. Wait ten minutes, or overnight for serious matters. Then ask: what did they actually do? What did they probably intend? What outcome do I want? Is anger the best way to get it?",
        "Calm is not weakness. A Stoic can still say no, set limits, give hard feedback, report wrongdoing. The difference is that they do it with a clear head. Marcus's line on revenge sums it up: the best answer to a wrong is not to become like the one who did it."
      ],
      do: "Use the Cooldown timer in Practice the next time you feel the heat rise, or practise it now on a minor annoyance.",
      ask: "Think of the last time I acted in anger. What did it cost, and what did it fix?",
      q: { t: "The best revenge is not to be like the one who wronged you.", by: "Marcus Aurelius", ref: "Meditations 6.6" } },
    { id: "4-4", t: "Setbacks, Loss and Grief",
      idea: "Feel it, then work with it. Stoicism allows tears and values support; it asks you not to be ruled by them.",
      body: [
        "On loss, Epictetus recommends a hard but useful discipline: do not say 'I have lost it', say 'I have given it back'. Everything, including people and years, is on loan. It is a way of loving fully while remembering that nothing is owed to us. For many people the idea is consoling. For some it feels too sharp in fresh grief, and that is a fair reaction: Seneca himself wrote tenderly to the bereaved and accepted tears, advising only that grief should not be turned into a performance.",
        "For setbacks such as failure, rejection or a layoff, use a four-line review: what happened (facts only), what part was mine, what I would do differently, what I keep. Own the mistakes without beating yourself up. Failure is an event, not your identity.",
        "If grief or low mood is heavy, lasts a long time, or stops you functioning, reach out to people you trust and to a professional. Philosophy is a companion in hard times. It is not meant to carry the weight alone."
      ],
      do: "Run the four-line review on one setback from the past year that still bothers you.",
      ask: "What did this setback give me that a smooth path would not have?",
      q: { t: "Never say of anything 'I have lost it'. Say 'I have given it back'.", by: "Epictetus", ref: "Enchiridion 11" } }
  ]
}
];
