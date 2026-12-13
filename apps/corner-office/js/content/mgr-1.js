CO.add("manager", `
# How the managerial round works

## What the hiring manager is really checking
p: The hiring manager will live with the result of this decision. They are asking themselves five questions: can this person do the work, will they need constant follow-up, how do they behave when things break, will the team like working with them, and will they stay long enough to repay the effort.
h: Prepare a story bank
- Six to eight real stories: a success, a failure, a conflict, a tight deadline, a learning curve, helping someone, pushing back, and taking initiative.
- For each story note the situation, your action, the number or result, and the lesson.
- One story can answer several questions. Practise changing the emphasis.
h: STAR in thirty seconds each
- Situation: where and what was at stake.
- Task: what was yours.
- Action: what you did, in steps. Say "I", not only "we".
- Result: a number, a decision or a change that lasted.
tip: If you do not remember an exact number, say "roughly" and never invent one.

# Projects and ownership

## Tell me about the most challenging project you have worked on.
h: Cover these
- Why it was hard.
- What you personally decided.
- The trade-off you accepted.
- The outcome and what you would change.
say[Backend engineer]: We had to back up configuration from thousands of network devices every night, and the old script took so long it ran into the working day. I redesigned it so that each device became a message on a queue, with several workers and a retry with a limit. The difficult part was that some devices could not take parallel connections, so I grouped work by site. The run time fell from many hours to about two. If I did it again I would add the dashboard on day one, not after the first failure.
say[Operations]: We moved two hundred vendors to a new portal during the festive season. The risk was missed payments. I ran both systems in parallel for two weeks, moved the twenty largest vendors first with a named contact each, and tracked every mismatch in one sheet. No payment was missed.
say[Fresher]: In my final year project our recognition model worked on our laptops but not in the lab lighting. We collected more images in that lighting and added a simple brightness correction. Accuracy recovered, and I learned to test where the thing will actually run.
q[What was your individual contribution?]: The queue design, the retry rules and the site grouping were mine. A colleague built the device adapters and we reviewed each other's work.
q[What would you do differently?]: I would agree on success measures at the start. We spent a week debating whether it was fast enough because nobody had written a target.

## Explain your current project and your role in it.
h: Explain it in layers
- One sentence for a non-expert.
- The main components and flow.
- Your area and one decision you own.
say[Example]: It is the system that shows business errors to users of our loan app in clear language. Requests pass through our APIs, which map internal failures to messages that the business team can edit in a portal. I own the newer version of those APIs and the rollout, which we do for a small set of users first so that we can switch back safely.
tip: Draw it if there is a board. Ask how deep they want you to go.

## Tell me about a time you took initiative.
say[Automation]: Every release someone spent an hour copying values between environments, and twice it went wrong. Nobody had been asked to fix it. I wrote a script over two evenings, showed it to my lead, and we added it to the pipeline. Release errors from that step stopped.
say[Documentation]: New joiners kept asking the same setup questions. I wrote a one page guide and asked the next joiner to correct it while using it. Setup went from two days to half a day.
say[Customer]: I noticed the same complaint in three support tickets. I collected them, showed the pattern to the product owner, and proposed a small change. It went into the next sprint and the tickets stopped.

## Describe a time you met a very tight deadline.
h: Show choices, not only long hours
say[Scope]: A regulator's change had to go live in ten days against an estimate of three weeks. I separated what the rule required from what we wanted to improve, agreed the smaller scope in writing, and gave a daily update. We shipped on day nine and did the improvements in the next cycle.
say[Parallel work]: The design had dependencies, so I defined the interfaces on the first day and stubbed them. Three of us could then work at once, and integration took one day in place of five.

## Tell me about a time you missed a deadline.
say[Answer]: A report integration slipped by a week because I assumed the partner's test system behaved like production. I told my manager as soon as I saw the gap, with a new date and what we could deliver on the original one. Since then I ask for a sample call against the real interface before I estimate.
avoid: Claiming you have never missed one.

## How do you estimate your work?
say[Method]: I break it into pieces no larger than a day or two, mark the unknowns, and give a range. For a big unknown I ask for a short spike first. I add review, testing and deployment time, which people often forget, and I revisit the estimate when I learn something new.
say[Example]: I once said five to eight days, depending on whether the old data was clean. On day two I found it was not, said so with the new figure, and nobody was surprised at the end.

## How do you ensure the quality of your work?
say[Engineer]: I write down edge cases before coding, add tests for the risky logic, keep changes small enough to review properly, and watch logs and metrics after release. My definition of done includes the alert that tells us if it breaks.
say[Non-technical]: I use a checklist for repeated work, ask a second person to check anything that reaches a client, and look back monthly at the errors to remove their cause.
`);
