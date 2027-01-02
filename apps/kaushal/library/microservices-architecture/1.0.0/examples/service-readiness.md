# Service readiness: <name>

| Question | Answer |
|---|---|
| Which change, load or failure must be independent? | |
| Which data does it own, and who else needs to read it? | |
| Which calls are synchronous, and what happens when each one is down? | |
| Which team is on call for it? | |
| Could it be a module in an existing service for now? Why not? | |

**Before the first production request**

- [ ] Deploys and rolls back alone, without a change window
- [ ] Liveness and readiness probes, graceful shutdown
- [ ] Rate, error and duration metrics, one SLO, one alert with a runbook
- [ ] Trace context accepted and passed on
- [ ] Timeouts on every outgoing call
- [ ] Own credentials with least access
- [ ] Backup restored once in a test
