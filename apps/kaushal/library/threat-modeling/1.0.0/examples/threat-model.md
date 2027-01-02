# Threat model: refund by support agent

**Flow:** agent browser → admin API → order database → payment provider
**Trust boundaries:** browser to API, API to provider
**Assets:** money, customer data, the refund history

| Id | STRIDE | Threat | Harm / ease | Decision | Test |
|---|---|---|---|---|---|
| T-01 | Elevation | An agent who guesses order ids can refund orders of another region | High / easy | Fix: region filter in the query | `agentCannotRefundOtherRegion` |
| T-02 | Tampering | An agent can refund more than was paid by sending two requests at once | High / medium | Fix: conditional update on the refundable amount | `parallelRefundsNeverExceedPayment` |
| T-03 | Repudiation | An agent can deny having refunded a friend | Medium / easy | Fix: append-only audit record with agent and reason | `refundWritesAuditRecord` |
| T-04 | Spoofing | A stolen session can issue refunds | High / medium | Reduce: 15-minute idle limit, second factor above ₹10,000 | `largeRefundNeedsSecondFactor` |
| T-05 | Denial | A script can lock many orders | Low / medium | Accept until the limit per agent ships. Owner: R. Mehta, review 2027-03 | none yet |
