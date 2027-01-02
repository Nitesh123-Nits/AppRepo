/** The vocabulary of the app: skills, the topics inside them, difficulty and practice modes. */
export const SKILLS = {
  logic: 'Logical reasoning',
  critical: 'Critical evaluation',
  analysis: 'Analytical ability',
  bias: 'Bias awareness',
  problem: 'Problem solving',
  decision: 'Decision making',
  creative: 'Creative thinking',
};
export const DIFFICULTY = ['', 'Beginner', 'Intermediate', 'Advanced', 'Expert'];

// id: [name, hint shown after a first wrong answer]. Hints ask; they never tell.
const topics = {
  logic: {
    deductive: ['Deduction', 'Can you imagine all the facts being true and your answer being false?'],
    inductive: ['Induction', 'How many cases are there, how varied are they, and who or what is missing from them?'],
    abductive: ['Best explanation', 'Which details does your answer leave unexplained?'],
    conditional: ['If-then reasoning', 'Which side of the "if… then" does your fact sit on? Could something else lead to the same result?'],
    analogy: ['Analogy', 'What exactly is the relationship? Does it still hold where the conclusion needs it?'],
    causal: ['Cause and effect', 'What would have happened without the supposed cause?'],
    pattern: ['Patterns', 'What rule are you using? Try it on a case that should break it.'],
    sequence: ['Number sequences', 'Look at the gaps between the terms. Is there more than one thread?'],
    verbal: ['Precise language', 'What is the least that the speaker could mean and still be telling the truth?'],
    assumption: ['Statement and assumption', 'Suppose your option were false. Would the argument collapse?'],
    syllogism: ['Syllogisms', 'Draw the groups as circles. Can you place them so that your answer is wrong?'],
    contradiction: ['Contradictions', 'Assume that it is true and follow every consequence. Where does it clash?'],
  },
  critical: {
    argument: ['Finding the argument', 'Ask "so what?" after each sentence. Where do they all lead?'],
    'hidden-assumption': ['Hidden assumptions', 'What has to be true for the reason to support the conclusion?'],
    'fact-opinion': ['Fact and opinion', 'How would you check this statement?'],
    evidence: ['Strength of evidence', 'Could you see this evidence even if the claim were false?'],
    'missing-info': ['Missing information', 'Compared with what, out of how many, and who chose them?'],
    inconsistency: ['Inconsistencies', 'Take the strongest word and test it against the other sentences.'],
    misleading: ['Misleading conclusions', 'Everything may be accurate. What impression does it create, and is that justified?'],
    counterargument: ['Counterarguments', 'Does your answer address the reason that was given, or only the conclusion?'],
    alternative: ['Other explanations', 'What else could have produced exactly the same facts?'],
    fallacy: ['Fallacies', 'Put the mistake into your own words first. Which name fits it?'],
    case: ['Case analysis', 'Go back to the text. What does it say, and what did you add?'],
  },
  analysis: {
    credibility: ['Source credibility', 'Who benefits if you believe this, and who says so who does not?'],
    statistics: ['Statistics', 'Picture 1,000 real people or cases and count them.'],
    graphs: ['Graphs', 'Read the axes before the shape. Where do they start, and what is counted?'],
    correlation: ['Correlation and cause', 'Could the arrow point the other way? Could a third thing move both?'],
    'fact-check': ['Fact-checking', 'Where did this first appear?'],
    research: ['Reading research', 'In whom was it tested, how many things were tried, and was it repeated?'],
    'evidence-quality': ['Quality of evidence', 'Which design makes the fairest comparison?'],
    manipulation: ['Manipulation', 'What does this want you to do, and how quickly?'],
    feedback: ['Feedback loops', 'Follow the change all the way round. Does it come back stronger or weaker?'],
    dependency: ['Dependencies', 'What do all the parts rely on?'],
    bottleneck: ['Bottlenecks', 'Where does work wait?'],
    unintended: ['Unintended effects', 'How will people adapt to this?'],
    delay: ['Delays', 'How long does it take for the effect to appear? What happens meanwhile?'],
    emergence: ['Emergent behaviour', 'What if no single part is at fault?'],
    horizon: ['Short and long term', 'What does this look like after a week, a year and five years?'],
    mapping: ['Cause-and-effect maps', 'If the first thing goes up, does the second go up or down?'],
  },
  bias: {
    confirmation: ['Confirmation bias', 'What would you expect to see if you were wrong?'],
    anchoring: ['Anchoring', 'Which number did you hear first? What would you say without it?'],
    availability: ['Availability', 'How often does it happen, and how easily does it come to mind?'],
    survivorship: ['Survivorship bias', 'Who or what never reached you?'],
    dunning: ['Dunning-Kruger effect', 'How would someone without the skill notice that it is missing?'],
    'sunk-cost': ['Sunk cost', 'Draw a line at today. What changes from here on?'],
    halo: ['Halo effect', 'Which quality was actually observed, and which was inferred?'],
    hindsight: ['Hindsight bias', 'What could be known at the time?'],
    framing: ['Framing', 'Say the same fact the other way round. Does it still feel the same?'],
    overconfidence: ['Overconfidence', 'How did similar things turn out before?'],
    'loss-aversion': ['Loss aversion', 'If you already had the alternative, would you swap back?'],
    attribution: ['Attribution error', 'Which situation could explain the same behaviour?'],
  },
  problem: {
    'first-principles': ['First principles', 'What is truly required here, and what is just customary?'],
    'root-cause': ['Root cause analysis', 'If you did only this, would the problem come back?'],
    'five-whys': ['Five Whys', 'Does this "why" follow from the last answer?'],
    mece: ['MECE', 'Can one example fit in two groups, or in none?'],
    pareto: ['Pareto principle', 'What are you counting, and is each item equally important?'],
    'systems-thinking': ['Systems thinking', 'Does the fix feed the problem?'],
    'design-thinking': ['Design thinking', 'What do you know about the people, and what are you guessing?'],
    swot: ['SWOT', 'Is it inside or outside? Does it help or harm?'],
    'decision-tree': ['Decision trees', 'Multiply each outcome by its chance, and then compare.'],
    hypothesis: ['Hypotheses', 'What result would prove it wrong?'],
    inversion: ['Inversion', 'What would guarantee failure?'],
    'second-order': ['Second-order thinking', 'And then what? How will people adapt?'],
  },
  decision: {
    information: ['Deciding with what you know', 'Could anything you might still learn change your choice?'],
    investigation: ['Finding out first', 'Which question would rule out the most explanations?'],
    priority: ['Setting priorities', 'What does each day of delay cost?'],
    risk: ['Weighing risk', 'How likely is it, how bad is it, and could you survive it?'],
    conflict: ['Conflicting views', 'What can each of them see that the other cannot?'],
    tradeoff: ['Trade-offs', 'What matters to you, and did you decide that before you looked at the options?'],
    simulation: ['Decision simulations', 'Which step would teach you the most before you commit?'],
  },
  creative: {
    uses: ['Alternative uses', ''], 'what-if': ['What if…', ''], reverse: ['Reverse thinking', ''], association: ['Associations', ''],
    'pattern-break': ['Breaking patterns', ''], constraint: ['Constraints', ''], multi: ['Many solutions', ''], 'creative-solve': ['Creative problem solving', ''],
  },
};
export const SUBS = Object.fromEntries(Object.entries(topics).flatMap(([skill, subs]) => Object.entries(subs).map(([id, [name, hint]]) => [id, { id, name, hint, skill }])));
export const SYSTEM_SUBS = ['feedback', 'dependency', 'bottleneck', 'unintended', 'delay', 'emergence', 'horizon', 'mapping'];
export const subsOf = skill => Object.values(SUBS).filter(s => s.skill === skill);

export const DOMAINS = {
  business: 'Business and entrepreneurship', engineering: 'Software and technology', science: 'Science and research', finance: 'Finance and economics',
  workplace: 'Workplace', leadership: 'Leadership', everyday: 'Everyday life', social: 'Social situations', strategy: 'Strategy and planning',
};
export const DIMENSIONS = {
  analysis: 'Quality of analysis', evidence: 'Use of evidence', risk: 'Risk assessment', options: 'Alternatives considered', longterm: 'Long-term consequences', uncertainty: 'Handling uncertainty',
};
/** What a person claims when they pick a confidence button, compared later with how often they were right. */
export const CONFIDENCE = { 1: { name: 'Guessing', claim: 0.4 }, 2: { name: 'Fairly sure', claim: 0.7 }, 3: { name: 'Certain', claim: 0.95 } };
