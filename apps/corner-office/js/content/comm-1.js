CO.add("communicate", `
# Foundations

## The five habits of clear workplace communication
p: Most workplace problems that look like attitude problems are unclear messages. These habits fix most of them.
h: The habits
- Lead with the point: the decision, request or risk goes in the first sentence.
- Say what you need and by when.
- Separate facts from guesses, out loud.
- Match the channel to the stakes: chat for quick, email for record, call for nuance or tension.
- Close the loop: tell the person when it is done, or when it will not be.
say[Point first]: I need your approval by Thursday to move the release to Monday. The reason is that testing found a payment bug; the fix is ready but needs one more day of checks.
bad[Point buried]: So last week we started testing and there were a few things, and the team has been working on it, and I was wondering about the release.

## Listening so people feel heard
h: Three moves
- Let them finish before you answer.
- Say back what you understood in your own words.
- Ask one question before giving advice.
say[Reflect]: So the main worry is that we will be blamed if the data is wrong, not the extra work. Did I get that right?
say[Ask first]: Before I suggest anything, what have you already tried?

# With colleagues

## Asking a colleague for help
h: Make it easy to say yes
- What you are doing, what you tried, what exactly you need, how long it takes.
say[Good request]: Do you have fifteen minutes this afternoon? My service times out when calling the ledger API. I checked the logs and raised the timeout with no change. You have worked with that API, so I would value your guess.
bad[Vague]: Hey, it is not working. Can you check?

## Saying no to a colleague without damaging the relationship
h: Acknowledge, state the limit, offer a route
say[No capacity]: I would like to help, but I am on the release until Friday. I can look at it Monday morning, or Kiran knows that module well.
say[Not my area]: This sits with the platform team. I will introduce you in their channel so you do not have to explain it twice.
say[Repeated asks]: Happy to show you how I do it, once, so you have it for next time. Does four o'clock work?

## Disagreeing with a peer
h: Argue about the problem, not the person
- Name what you agree with first.
- State the concern with an example or data.
- Propose a way to decide.
say[In review]: I like that this keeps the change small. My concern is the retry without a limit: if the partner is down we will keep hammering it. Could we cap it at three with backoff? Happy to pair on it.
say[Stuck]: We both have reasonable points. Shall we try the simple version on one endpoint and measure for a week?

## Handling a colleague who interrupts or talks over you
say[In the moment]: Let me finish this point and then I would like to hear yours.
say[Privately]: In the planning meeting I got cut off a few times. I know you were excited about it. Could you let me finish first next time?

# With your manager

## Your weekly update
h: Four lines
- Done, with the effect.
- Next.
- Risk or blocker.
- What you need from them.
say[Example]: Done: the new export is live; support saves about an hour a day. Next: audit logging, due the 20th. Risk: the vendor has not shared test keys, which may move it by three days. Need: a nudge from you to their manager.

## One-to-one meetings that actually help you
h: Bring an agenda
- One decision you need.
- One thing you want feedback on.
- One career topic every month.
say[Feedback]: What is one thing I could do differently that would make your job easier?
say[Career]: I would like to be ready for the next level in about a year. What would you need to see from me?
say[Workload]: I have four items in progress. Can we agree which two matter most this week?

## Telling your manager bad news
h: Early, factual, with options
say[Slip]: I want to flag this early: the migration will not make the 15th. The old data has duplicates we did not expect. Option one is to move to the 19th. Option two is to migrate active accounts on the 15th and the rest after. I recommend the second.
say[Your mistake]: I made an error: I ran the script against the wrong date range, so 120 reports went out with old figures. I have stopped the job and have the corrected list. I suggest we send a short correction today; here is a draft.

## Saying no, or "not now", to your manager
h: Trade-off, not refusal
say[Overloaded]: I can take this on. It means the dashboard moves to next week. Are you happy with that, or should the dashboard stay first?
say[Unrealistic date]: With the current scope I can do it by the 25th. For the 18th we would need to leave out the bulk upload. Which matters more?
say[Out of hours]: I can cover this Saturday. I would not be able to make a habit of it, so could we look at how the Friday releases get planned?

## Asking for feedback and receiving it well
say[Ask]: In yesterday's presentation, what worked and what should I change?
say[Receive]: Thank you. Can you give me an example, so I recognise it next time?
say[Disagree gently]: I see why it looked that way. I did raise it on Monday, but clearly not loudly enough. Next time I will put the risk in the subject line.
avoid: Explaining yourself before you have understood the point.

# With seniors and other teams

## Talking to a skip-level or a senior leader
h: Short, outcome first, know your number
say[Introduction]: I am in the payments team. I work on the reconciliation service; this quarter we cut mismatches by about a third. I am curious what you see as the biggest problem for our area next year.
say[If asked how it is going]: Going well overall. The one thing slowing us is waiting on test environments; we lose about two days a sprint.
avoid: Complaining about your manager or surprising them. Tell your manager if you raised something important.

## Working with a team that does not report to you
h: Shared goal, clear ask, visible agreement
say[Request]: We both want the launch on the 1st. We need the webhook from your side by the 20th so we have a week to test. Is that realistic, and if not, what date is?
say[Follow up]: Writing down what we agreed: webhook on staging by the 20th, our test results by the 24th. Reply if I missed anything.
say[Escalate fairly]: Ravi, we are both stuck on priority here. Shall we take it to our two managers together?
`);
