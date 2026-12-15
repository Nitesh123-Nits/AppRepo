---
id: method
title: The Troubleshooting Method
blurb: A repeatable way from symptom to root cause, mitigation and prevention. Start here.
icon: target
order: 1
---

Production incidents are rarely solved by knowing more commands. They are solved by **narrowing possibilities with evidence**, faster than the damage grows. This chapter is the loop every scenario in the app follows.

## The 18-step workflow

| # | Step | Question it answers |
|---|---|---|
| 1 | Understand the symptoms | What exactly is observed, since when, for whom? |
| 2 | Severity and business impact | How bad, and is data or money at risk? |
| 3 | Identify the affected component | Where does it start: edge, service, dependency? |
| 4 | Gather evidence | What do metrics, logs and traces already say? |
| 5 | Check logs | What is the dominant error, and when did it first appear? |
| 6 | Inspect metrics | What changed against baseline: rate, errors, duration, saturation? |
| 7 | Analyse traces | Which span or hop consumes the time or fails? |
| 8 | Investigate application behaviour | Threads, pools, queues, locks, caches, feature flags |
| 9 | Inspect JVM and runtime | Heap, GC, threads, CPU, native memory |
| 10 | Investigate database and infrastructure | Queries, locks, pools, nodes, network |
| 11 | Form hypotheses | Which 2–4 explanations fit all the evidence? |
| 12 | Validate or eliminate | What cheap test would disprove each one? |
| 13 | Identify the root cause | Why did it happen, and why now? |
| 14 | Safe mitigation | What stops the impact fastest with the least risk? |
| 15 | Permanent fix | What removes the cause, not just the symptom? |
| 16 | Verify recovery | What evidence proves it is fixed? |
| 17 | Document | Timeline, cause, impact, resolution |
| 18 | Prevent | Which alert, test, limit or design change closes the gap? |

> [!TIP]
> Steps 4–12 are a loop, not a line. Each result changes which hypotheses survive and which check is cheapest next.

## The hypothesis loop

1. **Observe**: write the symptom in measurable terms ("p99 on `/checkout` went from 400 ms to 6 s at 14:02").
2. **Hypothesise**: list competing explanations. Never assume one symptom has one cause.
3. **Predict**: for each, state what you would see if it were true, and what would **disprove** it.
4. **Test the cheapest, most discriminating check first**: the one whose result eliminates the most hypotheses.
5. **Update**: drop what was disproved; raise confidence in what survived; repeat.
6. **Confirm before you fix**: a fix that "worked" proves nothing unless you can explain why.

### What makes a check good

- **Cheap and safe**: a metric, a log filter or a trace beats a heap dump on a live node.
- **Discriminating**: it splits possibilities in half (is CPU high? is it one pod or all?).
- **Read-only first**: mutate production only when you must, and know the rollback.

## Severity and impact

| Level | Typical meaning | Response |
|---|---|---|
| **SEV1** | Outage or data loss risk on a critical path | Page everyone needed, incident commander, updates every 15–30 min |
| **SEV2** | Major degradation, large share of users | Page on-call, active mitigation, updates hourly |
| **SEV3** | Partial or workaround exists | Work in hours; ticket |
| **SEV4** | Minor, cosmetic or single user | Backlog |

Judge by **user and business impact**, not by how scary the graph looks. A 2% error rate on payments can outrank 50% errors on a settings page.

## Mitigation is not resolution

| | Mitigation | Resolution |
|---|---|---|
| Goal | Stop the impact now | Remove the cause |
| Examples | Roll back, disable a flag, scale out, fail over, shed load, restart a stuck pod | Fix the bug, add the index, set the timeout, redesign the retry |
| Risk | Must be low and reversible | Normal change process |
| Done when | Users recover | Cause is gone and prevention is in place |

> [!WARN]
> Restarting a pod can erase the evidence. Capture thread dumps, a heap histogram and logs **before** you restart when you can do it safely.

## The first five minutes

1. **Confirm** the incident with an independent signal.
2. **Blast radius**: everyone or a slice (region, tenant, version, pod)?
3. **Affected services**: start at the user edge and walk inward.
4. **Baseline**: compare with the same time yesterday and last week.
5. **Recent changes**: deploys, config, flags, schema, certificates, traffic, infrastructure.
6. **Dependencies**: DB, cache, broker, downstream, DNS.
7. **Decide**: mitigate or roll back now, or keep investigating safely?

## Reading the three pillars together

| Signal | Best at | Weak at |
|---|---|---|
| **Metrics** | Detecting, trends, saturation, comparing with baseline | Explaining one specific request |
| **Logs** | The exact error, payloads, ordering of events | Aggregates at scale without structure |
| **Traces** | Where time or errors occur across services | Unsampled or async gaps |

A strong investigation uses **metrics to find where**, **traces to find which hop**, **logs to find why**.

## Incident roles

- **Incident commander**: owns decisions and communication cadence; does not debug.
- **Operations lead**: drives the investigation and mitigation.
- **Communications lead**: updates stakeholders and status page.
- **Scribe**: keeps the timestamped timeline (it becomes the postmortem).

For a small team one person may hold two roles, but **never debug and command at once** in a SEV1.

## Thinking traps

| Trap | What it looks like | Antidote |
|---|---|---|
| Anchoring | "It's the database, it always is" | List three alternatives before testing the favourite |
| Correlation as cause | A deploy happened at 14:00, so it is the deploy | Check whether old pods are unaffected; look for a mechanism |
| Confirmation bias | Reading logs only for the error you expect | Count the error families; look at what you did not expect |
| Restart worship | "Restart fixed it, done" | A restart is a mitigation; find out why it was needed |
| Tool tunnelling | Staring at one dashboard | Re-check the edge: is the user symptom actually improving? |
| Alert-as-truth | The alert says X, so X | Verify with an independent signal |

## How to use this app during an incident

1. Search the symptom or paste the error message.
2. Open the scenario and tick the **First 5 minutes** checklist.
3. Follow the **decision tree**, run read-only commands first, record findings.
4. Pick a **mitigation** with its rollback; apply and watch the recovery metrics.
5. Use the **Document** tab to turn the timeline into a blameless postmortem.
