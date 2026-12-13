CO.add("hr", `
# Fit and behaviour

## Why should we hire you?
why: This is your closing pitch. Connect their need to your proof.
h: Three points
- You can do the work: matching skills.
- You have done something similar: evidence.
- You will be good to work with: how you operate.
say[Experienced]: You need someone who can stabilise the order service and help move it to events. I have done a similar migration with Kafka, including handling duplicate messages. And I document as I go, so the knowledge does not stay with me.
say[Fresher]: I will not pretend to have your experience, but I learn fast and I finish what I start. I taught myself Spring Boot in two months and deployed a working project. Give me a mentor for the first few weeks and I will be contributing soon.
say[Switching domain]: I bring five years of customer handling to a product role. I have heard the complaints first hand, so I know which features matter and which only look good in a demo.
bad[Comparing]: I am better than the other candidates.

## Tell me about a time you had a conflict with a colleague.
why: They want to know whether you can disagree without damaging the relationship.
h: Use STAR
- Situation and Task in two sentences.
- Action: what you did, especially how you listened.
- Result and what you learned.
say[Design disagreement]: A teammate and I disagreed about whether to add a new service or extend the existing one. The discussion was going round in comments, so I asked for thirty minutes together. We listed what each option would cost in six months. His concern about deployment risk was valid, and we extended the existing service with clear module boundaries. We shipped on time and split it a year later, when it was justified.
say[Missed handover]: A colleague in another team kept sending files late and my report slipped. Instead of escalating, I asked what made it hard. His data was only ready after noon. We moved my deadline by two hours and automated the transfer, and it has not been late since.
say[Tone in reviews]: A junior felt my review comments were harsh. I asked her to show me which ones. She was right that they read as orders. I now write the reason and a suggestion, and for anything longer than three comments I call.
avoid: "I have never had a conflict." It suggests you avoid them or do not notice them.

## Tell me about a time you failed.
why: Ownership and learning matter more than the failure itself.
h: How to answer
- A real failure with limited damage.
- Your part, stated plainly, with no blame.
- The fix and the system you put in place.
say[Bad release]: I released a configuration change without testing it against production-like data, and one report showed wrong totals for a day. I rolled it back, told my lead before anyone complained, and added a test with real data shapes to our pipeline. It has caught two issues since.
say[Missed deadline]: I estimated an integration at one week without reading the partner's documentation properly. It took three. I now spend half a day on a spike before giving any estimate for an unfamiliar system.
say[People]: I once rewrote a junior's work overnight to meet a date. We met it, but he stopped volunteering. I apologised, and on the next feature I set checkpoints so problems showed early and he kept ownership.
bad[Blaming]: The project failed because the client kept changing requirements.

## Are you a team player or do you prefer working alone?
say[Both]: Both, at different moments. I like quiet time to think through a design or write code, and then I want other people to challenge it. In my current team I take a task alone, share the approach early, and ask for review before it is large.
say[Example]: During our migration I worked alone on the data script, but the cutover needed four people with clear roles, and I coordinated that checklist. I am comfortable in either.

## Describe your ideal work environment.
h: Describe something true of them
say[Example]: One where goals are clear, people can disagree respectfully, and mistakes are discussed to fix the system and not to find someone to blame. I also value a manager who gives feedback during the year and not only at appraisal time. How does your team handle that?

## How do you handle criticism or negative feedback?
h: Show the loop
- Listen without defending.
- Ask for an example.
- Change something and check back.
say[Example]: My manager told me my status updates were too detailed and leadership could not find the risk. It stung for a minute. I asked to see one she liked, changed to a three line format with the risk first, and asked a month later whether it worked. It did.

## What would you do if you disagreed with your manager?
say[Answer]: I would first make sure I understand their reasons, because they often have information I do not. If I still disagree, I raise it privately with facts and an alternative. If they decide to go ahead and it is not unethical or unsafe, I commit fully and do not say "I told you so" later. If it were unsafe or unethical, I would not do it and would use the proper channel.
say[With example]: My manager wanted to skip load testing to make a date. I showed last month's peak traffic and proposed a two hour test on the riskiest path only. He agreed, and we found a connection limit before customers did.

## How do you prioritise when everything is urgent?
h: A visible method
- Impact and deadline for each item.
- Confirm the order with whoever owns the priorities.
- Tell people what will not happen today.
say[Example]: I write the list with who is affected and by when. A production issue for customers beats an internal report. If two managers both want the top slot, I put them in one message and ask them to decide the order. I do not decide it silently and disappoint one.

## Are you comfortable with rotational shifts or working weekends?
tip: Answer truthfully. Agreeing to something you cannot do leads to an early exit.
say[Flexible]: Yes, I am comfortable with shifts. Could you tell me how often the rotation changes and whether there is a shift allowance or compensatory off?
say[Limits]: I can support planned releases and a fair on-call rotation. Regular night shifts would be difficult for me at this stage. Is that a fixed part of the role?

## Are you willing to relocate or work from the office?
say[Yes]: Yes. I would need about three weeks to move. Is there any relocation support?
say[Conditional]: I can work from your office three days a week. Full relocation is difficult for me this year. Is hybrid possible for this position?
say[No]: I want to be honest: I cannot relocate at present. If the role must be based there, it is better we both know now.

## Are you interviewing anywhere else?
why: They want to know how quickly to move and how serious you are.
h: Be truthful and brief. Do not name companies or invent offers.
say[In process]: Yes, I am in discussions with a couple of companies. This role is high on my list because of the domain.
say[Have an offer]: I have one offer with a reply date of the twentieth. I would prefer to hear from you before that, if your process allows.
say[Only this one]: This is the main one I am pursuing right now. I am selective, and this role matched what I want.

## Do you have any gaps in your employment? Please explain.
h: State it, say what you did, return to the present
say[Health]: I took eight months off for a health matter that is now resolved. I am fully able to work, and I kept up with my field during the recovery.
say[Family]: I took a year to care for a parent. Things are stable now. During that time I completed a cloud certification.
say[Job search or exam]: I spent a year preparing for a government examination. It did not work out, but it taught me discipline, and I then completed two projects to get back into development.
avoid: Faking dates or experience. Background verification usually finds it and offers get withdrawn.
tip: You do not owe medical or personal detail. A short, confident line is enough.

## Why have you changed jobs so often?
say[Honest pattern]: Two of those moves were not my plan: one company shut the project and another was acquired. The third was a choice to move into backend work. I am now looking for a place to stay and grow for several years, which is why I am asking careful questions about the team.
say[Early career]: In my first two years I was still finding what I was good at. I know now, and my last role shows that: I stayed, got promoted and finished what I started.
`);
