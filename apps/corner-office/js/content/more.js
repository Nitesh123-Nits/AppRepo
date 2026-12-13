CO.more("What do you know about our company?", `
say[When you know little]: I will be honest that public information is limited. From your website I understand you handle logistics for online sellers. I would like to hear which problem this team is solving right now.
say[Fresher]: You build learning apps for school students, and I tried the free maths module before coming. The instant hints were useful. I would like to know how the team decides what to add next.
`);
CO.more("Describe your ideal work environment.", `
say[Engineer]: A team that reviews code kindly and seriously, has a way to release safely, and writes decisions down. I do my best work when I can see why a thing matters.
say[Fresher]: A place where I can ask questions without hesitation, have someone to learn from, and get real work early with a safety net.
`);
CO.more("How do you handle criticism or negative feedback?", `
say[When you partly disagree]: I thank them and ask for the specific instance. If part of it is right, I act on that part. If I think something was misread, I explain once, calmly, with what happened, and still ask what would have made it clearer.
say[Fresher]: In my internship my first code review had many comments. I felt discouraged, then grouped them into three themes and worked on those. My later reviews had far fewer.
`);
CO.more("How do you prioritise when everything is urgent?", `
say[Operations]: I sort by what breaks if it waits until tomorrow. Salary processing and a customer delivery come first. Then I tell everyone else the time they can expect it, so they are not chasing me.
say[Fresher]: I ask. I show my manager my list with my suggested order, so they only need to correct it.
`);
CO.more("What do your parents do? Tell me about your family.", `
say[Keeping it minimal]: I come from a small family in Nagpur, and they are supportive of my career. I am happy to tell you more about how I chose this field.
say[Self-made angle]: My father runs a small shop and my mother manages the home. Helping at the shop taught me to deal with customers, which still helps me at work.
`);
CO.more("What are your hobbies?", `
say[Reading]: I read about a book a month, mostly biographies. The last one made me start keeping a daily log of decisions.
say[Cooking]: I cook on weekends. It has taught me to prepare everything before starting, which I now do for releases too.
`);
CO.more("How many golf balls fit in a bus? (Puzzle or guess questions)", `
say[If stuck]: I have not solved this kind before, so let me break it into volume of the bus, volume of a ball and wasted space. Please stop me if you would like a different approach.
say[Short version]: Roughly one to two million. Usable volume near sixty cubic metres, about forty cubic centimetres per packed ball. The biggest uncertainty is how much the seats take.
`);
CO.more("Sell me this pen.", `
say[Value pitch]: This is for someone who takes notes in important meetings. It does not leak, it writes on the first stroke, and the refill lasts months. Would you like to try a line with it?
say[If they say no]: That is fair. May I ask what you use today and what annoys you about it? If nothing does, you probably do not need this one.
`);
CO.more("What would you do in your first 30, 60 and 90 days?", `
say[Lead role]: First month: one-to-ones with everyone, understand commitments and pain points, change nothing big. Second: agree two priorities with you and remove one blocker the team complains about. Third: show a measurable improvement and a six month plan.
say[Sales]: First month I learn the product and shadow calls. Second I own a territory list and build a pipeline. By the third I aim to close my first deals and share what objections I keep hearing.
`);
CO.more("Explain your current project and your role in it.", `
say[Non-technical]: I run the monthly onboarding of new distributors. Applications come in, are checked for documents, approved and set up in billing. I own the checking stage and the tracker everyone uses.
say[Fresher]: We built an attendance system using face detection. Teachers take a photo, the system marks who is present, and they can correct it. I wrote the backend and the correction screen.
`);
CO.more("Tell me about a time you missed a deadline.", `
say[Operations]: Month end closing was two days late because one region sent data in an old format. I had not confirmed the change reached them. Now I send the template with a named contact a week ahead and check that it was received.
say[Fresher]: I submitted a college module late because I left testing to the last day. I now keep the final two days only for testing.
`);
CO.more("Production is down and you do not know why. What do you do?", `
say[Fresher]: I would not try to fix it alone. I would tell the on-call senior immediately, share what I saw and when, help collect logs, and note the timeline for the review.
say[Lead]: I name an incident lead, a communicator and an investigator, set an update every fifteen minutes, and keep others out of the way. My job is decisions: whether to roll back and when to escalate.
`);
CO.more("How would you handle a mistake that only you know about?", `
say[With example]: I once noticed I had sent a test email to a small real customer list. Nobody had spotted it. I told my manager within ten minutes with the count and a draft apology. We sent it, and I added a block on real addresses in testing.
say[Message to manager]: I found an error of mine in last week's figures. It affects two reports. I have corrected the source and can send revised versions by noon.
`);
CO.more("What would you do if asked to do something unethical?", `
say[Sales]: If asked to promise a feature we do not have, I would say I can show the roadmap honestly and offer what we have today. A sale based on a false promise comes back as a cancellation.
say[Under pressure]: I would put my concern in writing, politely: here is the risk, here is what I can do instead. If it continued, I would use the compliance channel.
`);
CO.more("How do you handle a decision you strongly disagree with?", `
say[With example]: The team chose a library I thought was risky. I shared two concerns and a comparison. They went ahead, so I helped wrap it behind our own interface, which would make replacing it cheap. It worked out fine.
say[Short]: Disagree clearly while it is open, commit once it is closed, and bring new evidence, not old arguments, if I want to reopen it.
`);
CO.more("How do you work with a difficult person?", `
say[With example]: One reviewer rejected changes with one word comments. I asked for a short call, learned he was worried about production stability, and started including test results. The reviews became much shorter and calmer.
say[Stakeholder]: With a stakeholder who changed their mind often, I summarised each call in three lines and asked for a yes. The changes did not stop, but the arguments about them did.
`);
CO.more("How do you collaborate with non-technical teams?", `
say[With example]: Support kept asking why payments showed as pending. I made a one page table of each status in plain words and what to tell the customer. Tickets to engineering dropped.
say[Fresher]: I explain with an example from their day, avoid jargon, and check by asking them to tell me how they would use it.
`);
CO.more("What do you expect from your manager?", `
say[Growth]: A chance to stretch every few months, and honest feedback on where I fell short. I do not need step by step direction.
say[Fresher]: Some guidance at the start, a regular time for questions, and to be told early when I am doing something wrong.
`);
CO.more("What did you like and dislike about your current role?", `
say[Maintenance]: I liked learning how a large system behaves in production. I would like more new development, which is why this role interests me.
say[Process]: I liked the people and the trust I was given. Approvals for small changes took days; I proposed a lighter path for low-risk ones.
`);
CO.more("Why should I take you over someone with more experience?", `
say[Fresher]: I have no habits to unlearn, I have shown I can finish projects, and I will put in the effort to learn your way of working.
say[Domain]: I already know your domain. Someone with more years may know the technology deeper, but I know why a failed repayment matters and which edge cases the business cares about.
`);
CO.more("How long do you plan to stay with us?", `
say[Fresher]: I am looking for a place to build my foundation, so at least a few years, as long as I keep learning.
say[After short stints]: I understand why you ask. I want my next move to be a long one, and the things that would keep me are meaningful problems and fair growth. Both seem present here.
`);
CO.more("What will you do if the work turns out to be different from what was described?", `
say[Fresher]: As a beginner I expect to do many kinds of work. I would learn what I can from it and ask about my preferred area at the first review.
say[Experienced]: I would clarify early, in the first month, what changed and whether it is temporary. If it is temporary I will get on with it.
`);
