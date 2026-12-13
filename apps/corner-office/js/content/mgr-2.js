CO.add("manager", `
# Situations and judgement

## Production is down and you do not know why. What do you do?
h: Order matters
- Confirm the impact and tell the right people.
- Stop the bleeding: roll back, switch off the feature, or fail over.
- Then diagnose with data.
- Afterwards, a blameless review with actions that have owners.
say[Answer]: First I check what users cannot do and since when, and raise it in the incident channel so one person coordinates. Then I look at what changed: deployment, configuration, traffic or a dependency. If a recent change lines up, I roll it back before understanding it fully. Once stable I go through logs, metrics and traces to find the cause, and we write up what would have caught it earlier.

## Your teammate is not delivering and it is affecting you. What do you do?
h: Private and helpful first
say[Answer]: I talk to them alone and ask how it is going, without accusing. Often they are stuck or overloaded. I offer specific help and agree a date. If it continues and the delivery is at risk, I tell my manager the facts about the work and what I have tried, not a judgement about the person.
say[What to say to the teammate]: Hey, the payment screen is waiting on your API and I am a bit worried about Friday. Is something blocking you? I can take the error handling if that helps.

## You are given a task in a technology you do not know. What do you do?
say[Answer]: I spend the first day on the official documentation and a tiny working example. I write down what I still do not understand and ask someone who has used it for thirty minutes, with those questions ready. Then I deliver a small slice early so that wrong assumptions show up quickly.
say[Real example]: I had not used Kafka before a project. In a week I built a small producer and consumer, learned what happens when a consumer dies, and then raised the question of duplicate processing before we designed the service.

## A client or stakeholder keeps changing requirements. How do you handle it?
h: Make the cost visible
say[Answer]: I do not treat change as bad; it usually means they are learning. I write each change down, explain what it does to the date, and let them choose: move the date, drop something, or keep it for the next release. A short demo every week catches changes while they are cheap.
say[What to say]: We can add the export. It is about three days, so either the release moves to the eighteenth or the dashboard filter goes into the next one. Which do you prefer?

## Two senior people give you conflicting priorities. What do you do?
say[Answer]: I do not pick a side quietly. I put both requests and the effort for each in one message to my manager and the two of them, and ask for the order. Until I hear back I continue the one with the nearer customer impact and say that I am doing so.
say[Message]: Priya, Arun: I have both the audit report and the release fix for this week, and capacity for one. The fix is two days, the report three. Which should go first? I am starting the fix now as customers are affected, and will switch if you decide otherwise.

## How would you handle a mistake that only you know about?
why: An integrity check. There is one good direction: report it.
say[Answer]: I would report it at once with the impact, what I have done to contain it and the fix. Hiding it usually makes it bigger and costs trust that is very hard to get back.

## What would you do if asked to do something unethical?
say[Answer]: I would ask to understand it first, in case I have misread it. If it is really wrong, such as changing records or hiding a defect from a customer, I would say I cannot do it, suggest an honest alternative, and raise it through the proper channel if pushed.

## How do you handle a decision you strongly disagree with?
say[Answer]: I argue while the decision is open, with data and an alternative. Once it is made I support it properly. I may ask that we note a checkpoint: if a certain number goes wrong, we look again.

# Working with people

## Have you mentored or led anyone?
say[Lead]: I led three people for a four month project. I broke work so each had something to own, held a fifteen minute check twice a week focused on blockers, and reviewed early. All three presented their own part at the end.
say[Informal]: I have not had a formal reportee, but I onboarded two new joiners. I gave each a small real task in the first week and a daily slot for questions, which I reduced as they grew.
say[Fresher]: In college I coordinated a team of five for a festival. I learned that writing down who does what, by when, prevents most arguments.

## How do you give feedback to a colleague?
h: Situation, behaviour, impact, then ask
say[Example]: In yesterday's client call you answered before they finished twice. They seemed to stop sharing detail after that. What was going on from your side?
say[Positive]: The way you wrote the rollback steps yesterday saved us during the release. Please keep doing that.

## How do you work with a difficult person?
say[Answer]: I separate the behaviour from the person, keep requests specific and written, find out what they care about, and avoid discussing them with others. If it affects the work after I have tried directly, I ask my manager for help with facts.

## How do you collaborate with non-technical teams?
say[Answer]: I ask what they are trying to achieve and not only what they asked for. I explain options in terms of time, risk and what the customer will see. I confirm agreements in a short written summary, because people remember meetings differently.

# Motivation and fit

## What do you expect from your manager?
say[Answer]: Clear goals, honest feedback soon after things happen, and trust with support. In return I will raise risks early so that nothing surprises you.

## What did you like and dislike about your current role?
say[Answer]: I liked owning a service end to end and a team that reviews each other's work. What I would change is that priorities shift often without a written reason. It taught me to confirm scope in writing.
avoid: A long list of complaints.

## Why should I take you over someone with more experience?
say[Answer]: If you need the deepest experience on day one, they may be the better choice. What I offer is solid fundamentals, recent hands on work with your stack, and a record of learning quickly. By the sixth month I expect the gap on your codebase to be small, and I will likely stay and grow with the role.

## How long do you plan to stay with us?
say[Answer]: As long as I am contributing and growing, and I would like that to be several years. I am not moving lightly, which is why I have asked about the roadmap and how people progress here.

## What will you do if the work turns out to be different from what was described?
say[Answer]: Some difference is normal. I would do the work well, and after a few months talk openly with you about what I hoped to do and whether there is a path to it.

## Why is your appraisal rating average, or why were you not promoted?
h: No defensiveness
say[Answer]: That year I moved teams midway and spent months learning a new area. My manager's main feedback was to make my work more visible and to lead a design. I have done both since, including leading the new API version.
say[Promotion]: There were two openings and others were further along. I asked what was missing, got two clear points, and have been working on them.

# Questions for the manager

## Smart questions to ask the hiring manager
say[Priorities]: What is the most important problem you want this person to solve in the first six months?
say[Team health]: What does the on-call or workload look like in a normal month and a bad month?
say[Performance]: How is performance measured, and who is involved in that decision?
say[Decisions]: Can you tell me about a recent technical or business decision and how the team reached it?
say[Your concern]: Is there anything in my background that makes you hesitate? I would like the chance to address it.
tip: The last question is powerful. Stay calm with whatever you hear, answer in two sentences, and thank them.
`);
