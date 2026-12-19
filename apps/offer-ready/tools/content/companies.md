# Company preparation paths
# Interview formats below summarise what these companies describe publicly on their careers pages and what candidates commonly report.
# They change over time and vary by team and level; always confirm with the recruiter. Practice sets are general questions that fit each
# company's interview style and are NOT verified lists of questions asked there.

## Google
id: google
kind: product
focus: dsa, hld, behavioral
practice: merge-intervals, word-ladder, course-schedule, longest-increasing-subsequence-lis, serialize-and-deserialize-binary-tree, number-of-islands, sliding-window-maximum, hld-search-autocomplete, hld-youtube, consistent-hashing, star-method

### Typical interview rounds
Recruiter screen → one or two technical phone/video screens (coding in a shared doc) → onsite loop of roughly 4–5 interviews: mostly coding/algorithms, system design for experienced levels, and a "Googleyness and leadership" behavioral round. A hiring committee reviews the packet afterwards.

### DSA preparation focus
Strong emphasis on algorithms and clean problem solving: graphs (BFS/DFS, topological sort), trees, dynamic programming, intervals, heaps, binary search on answer. Expect follow-ups that change constraints. Code without IDE help and talk through complexity.

### LLD expectations
Usually not a separate round; code quality, abstractions and naming are judged inside coding interviews.

### HLD expectations
For experienced roles: large-scale distributed design with emphasis on scalability, data modelling, consistency trade-offs and back-of-envelope estimation.

### Core Java and backend focus
Language-agnostic; Java is fine. Know your language's collections and complexity costs precisely.

### Behavioral preparation
Collaboration, handling ambiguity, leadership without authority, learning from failure. Prepare STAR stories with measurable impact.

### Preparation checklist
- 150+ pattern-based problems with timed practice
- Explain complexity and edge cases unprompted
- 3–4 full system designs end to end with estimates
- 6 STAR stories mapped to collaboration, ambiguity and impact

## Meta
id: meta
kind: product
focus: dsa, hld, behavioral
practice: two-sum, valid-palindrome, binary-tree-right-side-view, lowest-common-ancestor-of-a-binary-tree, subarray-sum-equals-k, merge-k-sorted-lists, kth-largest-element-in-an-array, hld-news-feed, hld-instagram, hld-chat-application, conflict-resolution

### Typical interview rounds
Recruiter screen → technical screen (typically two coding problems in ~45 minutes) → onsite with coding rounds, a system design round (or product design for some roles), and a behavioral round.

### DSA preparation focus
Speed and accuracy on medium problems: arrays/strings, hashing, trees and graphs, intervals, heaps. Practise solving two problems per interview with clean, bug-free code.

### LLD expectations
Rarely a dedicated round for backend roles; clean code expected.

### HLD expectations
Social-scale systems: feeds, messaging, photo sharing, notifications. Focus on read/write paths, fan-out, caching and data partitioning.

### Core Java and backend focus
Language-agnostic; correctness and speed matter more than language trivia.

### Behavioral preparation
Impact, conflict resolution, working through ambiguity, growth. Expect deep follow-ups.

### Preparation checklist
- Two mediums in 40 minutes, repeatedly
- Feed/chat/photo designs with fan-out trade-offs
- Behavioral stories focused on impact and conflict

## Amazon
id: amazon
kind: product
focus: dsa, hld, lld, behavioral
practice: two-sum, number-of-islands, lru-cache, top-k-frequent-elements, merge-intervals, rotting-oranges, lld-parking-lot, hld-amazon, hld-notification-system, production-incident-ownership, star-method, decision-making

### Typical interview rounds
Online assessment for many roles → phone screen → loop of about 4–5 interviews mixing coding, system design (for experienced roles), and behavioral questions based on the Leadership Principles in every round. One interviewer is often a "bar raiser" from another team.

### DSA preparation focus
Practical mediums: trees, graphs, BFS/DFS, heaps/top-K, hashing, intervals, and design-flavoured problems like LRU cache.

### LLD expectations
Object-oriented design questions appear (parking lot, locker system, file system style problems): clean classes, extensibility.

### HLD expectations
Scalable services with clear APIs, data stores, queues and failure handling; cost and operational excellence often discussed.

### Core Java and backend focus
Language-agnostic, but backend roles probe distributed-systems fundamentals and operational ownership.

### Behavioral preparation
The Leadership Principles are published publicly; prepare at least two STAR stories per principle (customer obsession, ownership, dive deep, bias for action, deliver results, earn trust, disagree and commit…). Expect detailed drill-down questions.

### Preparation checklist
- 12+ STAR stories mapped to Leadership Principles
- OOD practice (parking lot, cache, file system)
- System design with failure modes and operational metrics

## Microsoft
id: microsoft
kind: product
focus: dsa, lld, hld
practice: reorder-list, validate-binary-search-tree, binary-tree-level-order-traversal, merge-two-sorted-lists, 3sum, word-search, lld-elevator-system, hld-url-shortener, solid-principles, tell-me-about-yourself

### Typical interview rounds
Recruiter screen → one or two technical screens → loop of roughly 4–5 interviews with coding, design (system or object-oriented depending on level), and behavioral questions; an "as appropriate" interviewer often decides at the end.

### DSA preparation focus
Linked lists, trees, strings, arrays, recursion and common DP. Clean, well-tested code and discussing test cases are valued.

### LLD expectations
Object-oriented design and class modelling questions are common for mid-level roles.

### HLD expectations
System design for senior roles, often tied to cloud services (Azure concepts are helpful but not required).

### Core Java and backend focus
Language-agnostic; .NET familiarity is a plus for some teams but Java is accepted.

### Behavioral preparation
Growth mindset, collaboration, customer focus.

### Preparation checklist
- Linked list and tree fluency
- One OOD problem per week
- Stories about learning and collaboration

## Uber
id: uber
kind: product
focus: dsa, hld, lld, production
practice: network-delay-time, course-schedule-ii, meeting-rooms-ii, find-median-from-data-stream, lld-cab-booking, hld-uber, hld-rate-limiter, kafka-delivery-semantics, prod-kafka-consumer-lag, prod-downstream-service-failure

### Typical interview rounds
Recruiter screen → coding screen → onsite with coding (algorithms and/or practical "machine coding"), system design, and a behavioral/collaboration round; some teams include a domain or architecture deep dive.

### DSA preparation focus
Graphs (shortest paths, topological sort), heaps, intervals, and practical coding with clean structure.

### LLD expectations
Machine-coding style rounds (build a working, extensible component in a limited time) are commonly reported for backend roles.

### HLD expectations
Real-time, geo-distributed systems: dispatch, location tracking, pricing, payments, event-driven architectures.

### Core Java and backend focus
Microservices, Kafka, resilience patterns, observability; Java and Go are common in backend teams.

### Behavioral preparation
Ownership in high-impact incidents, cross-team collaboration, decision making with data.

### Preparation checklist
- Machine-coding drills (90 minutes, working code)
- Geo/real-time system designs
- Kafka and resilience patterns in depth

## Netflix
id: netflix
kind: product
focus: hld, backend, production, behavioral
practice: hld-netflix, hld-youtube, circuit-breaker, bulkhead, distributed-tracing, prod-api-latency-spikes, prod-downstream-service-failure, java-completablefuture, decision-making, conflict-resolution

### Typical interview rounds
Process varies by team: recruiter and hiring-manager conversations, technical screens, and a loop with coding, system design and several culture-focused conversations. Senior hiring is common.

### DSA preparation focus
Practical coding; algorithms at a moderate level. Strong emphasis on real-world engineering judgement.

### LLD expectations
Clean, practical code and API design.

### HLD expectations
Highly available distributed systems, resilience, streaming, caching, multi-region operation.

### Core Java and backend focus
Java and Spring Boot are widely used in Netflix's open-source ecosystem; resilience patterns and observability matter.

### Behavioral preparation
Netflix publishes its culture memo: freedom and responsibility, candor, context not control, high performance. Expect deep discussions on judgement, feedback and ownership.

### Preparation checklist
- Read the public culture memo and prepare stories against it
- Resilience and multi-region design
- Concurrency and async Java

## Apple
id: apple
kind: product
focus: dsa, java, hld
practice: lru-cache, kth-largest-element-in-an-array, merge-intervals, hashmap-internals, concurrenthashmap, java-volatile, hld-distributed-cache, hld-file-upload-service, technical-challenge

### Typical interview rounds
Highly team-dependent: recruiter screen, hiring-manager screen, technical screens, and an onsite with several interviews from the team covering coding, domain/system design and team fit.

### DSA preparation focus
Moderate algorithms plus practical problem solving relevant to the team's domain.

### LLD expectations
Clean design and code quality.

### HLD expectations
Team-specific: services at scale, data pipelines, privacy-preserving designs.

### Core Java and backend focus
Language depth for the team's stack; for Java backend teams expect concurrency and JVM questions.

### Behavioral preparation
Craftsmanship, attention to detail, collaboration, privacy mindset.

### Preparation checklist
- Research the specific team's products
- Language depth (concurrency, memory)
- Practical system design

## Stripe
id: stripe
kind: product
focus: backend, hld, lld
practice: idempotency, hld-payment-system, lld-payment-gateway, api-versioning, rest-api-design, outbox-pattern, hld-rate-limiter, lld-rate-limiter, spring-exception-handling, technical-challenge

### Typical interview rounds
Commonly reported to include practical coding exercises (working code with tests rather than puzzles), integration/debugging-style exercises, system design and behavioral rounds. Check current details with the recruiter.

### DSA preparation focus
Practical coding: parsing, data transformation, implementing a small feature cleanly with tests.

### LLD expectations
Clean, extensible, well-tested code; API design taste.

### HLD expectations
API platforms, payments correctness, idempotency, rate limiting, ledgers, reliability.

### Core Java and backend focus
API design, error handling, idempotency, consistency and money handling.

### Behavioral preparation
User focus, rigour, ownership.

### Preparation checklist
- Write production-quality code fast with tests
- Payments and API design deep dive
- Debugging unfamiliar codebases

## Atlassian
id: atlassian
kind: product
focus: dsa, lld, hld, behavioral
practice: lld-rate-limiter, lld-snake-and-ladder, lld-task-scheduler, top-k-frequent-elements, hld-chat-application, hld-notification-system, rest-api-design, cross-team-collaboration, conflict-resolution

### Typical interview rounds
Recruiter screen → coding round(s) (often practical, sometimes code design) → system design for experienced roles → values interview and management/leadership interview depending on level.

### DSA preparation focus
Practical data structures and clean, extensible code; problems often evolve with new requirements mid-interview.

### LLD expectations
Code design with extensibility (adding features to your solution as requirements change).

### HLD expectations
Collaboration products at scale: real-time updates, notifications, multi-tenancy.

### Core Java and backend focus
Java and Kotlin are used in many teams; REST API design and multi-tenant SaaS concerns.

### Behavioral preparation
Atlassian publishes its company values; prepare stories that demonstrate them, plus teamwork and customer focus.

### Preparation checklist
- Practice evolving-requirement coding problems
- Multi-tenant SaaS design
- Values-based stories

## Rubrik
id: rubrik
kind: product
focus: dsa, hld, java, backend
practice: consistent-hashing, hld-dropbox, lld-file-storage, hld-distributed-job-scheduler, concurrenthashmap, java-wait-notify-conditions, thread-pool-executor, lru-cache, hld-sharding-partitioning, replication

### Typical interview rounds
Typically coding rounds (algorithms and data structures, sometimes concurrency), system design, and hiring-manager/behavioral conversations. Formats vary by team; confirm with the recruiter.

### DSA preparation focus
Strong algorithms and data structures; concurrency-aware coding is commonly emphasised for infrastructure roles.

### LLD expectations
Clean component design, thread safety and correctness.

### HLD expectations
Data management and storage systems: backup/recovery, deduplication, distributed metadata, job scheduling, replication.

### Core Java and backend focus
Concurrency primitives, memory and performance, distributed systems fundamentals.

### Behavioral preparation
Ownership, depth, working on hard infrastructure problems.

### Preparation checklist
- Concurrency coding drills
- Storage/dedup/replication designs
- Distributed systems fundamentals (consistency, partitioning)

## JPMorgan Chase
id: jpmorgan-chase
kind: finance
focus: java, spring, backend, dsa
practice: hashmap-internals, java-equals-hashcode, thread-pool-executor, java-completablefuture, spring-transactional-internals, jpa-n-plus-one, microservices-vs-monolith, kafka-fundamentals, two-sum, group-anagrams, tell-me-about-yourself

### Typical interview rounds
Often an online coding assessment (e.g. HackerRank) → technical interviews covering Java, Spring Boot, microservices and SQL → system/application design for senior roles → behavioral and managerial rounds ("Superday" formats are common for some programmes).

### DSA preparation focus
Easy-to-medium problems: arrays, strings, hashing, basic trees; correctness and clean Java.

### LLD expectations
OOP and design patterns, clean class design.

### HLD expectations
Banking-grade microservices: consistency, auditability, resilience, security.

### Core Java and backend focus
Deep Core Java (collections internals, concurrency, Java 8+), Spring Boot, JPA/Hibernate, REST, Kafka, SQL.

### Behavioral preparation
Ownership, risk awareness, collaboration in regulated environments.

### Preparation checklist
- Core Java internals and concurrency
- Spring/JPA transaction semantics
- SQL queries and joins
- Microservices + Kafka basics

## Morgan Stanley
id: morgan-stanley
kind: finance
focus: java, dsa, database, backend
practice: hashmap-internals, concurrenthashmap, java-memory-model, java-deadlock, jvm-garbage-collection, sql-window-functions, sql-isolation-levels, lru-cache, merge-intervals, java-streams-basics

### Typical interview rounds
Commonly an online assessment → multiple technical rounds focused on Java, data structures and problem solving → design and managerial rounds for experienced candidates.

### DSA preparation focus
Data structures fundamentals and medium problems; expect discussion of complexity and edge cases.

### LLD expectations
OOP principles and patterns.

### HLD expectations
Low-latency and reliable financial systems; consistency and concurrency trade-offs.

### Core Java and backend focus
Very deep Core Java: concurrency, JMM, GC, collections internals; SQL and transactions.

### Behavioral preparation
Teamwork, precision, ownership.

### Preparation checklist
- Concurrency and JVM internals
- SQL window functions and isolation
- Medium DSA practice in Java

## Goldman Sachs
id: goldman-sachs
kind: finance
focus: dsa, java, backend
practice: two-sum, 3sum, merge-intervals, longest-substring-without-repeating-characters, coin-change, hashmap-internals, java-completablefuture, java-thread-safety, hld-payment-system, sql-nth-highest-salary

### Typical interview rounds
Often a HackerRank-style online assessment → technical interviews (coding plus Java/system questions) → a multi-interview "Superday" for many roles, including behavioral components.

### DSA preparation focus
Medium algorithmic problems: arrays, strings, DP, graphs; clean Java solutions.

### LLD expectations
OOP and design patterns.

### HLD expectations
Trading/payments-style systems for senior roles: correctness, latency, reliability.

### Core Java and backend focus
Core Java, concurrency, collections, Spring Boot, SQL.

### Behavioral preparation
Teamwork, client focus, integrity.

### Preparation checklist
- Timed OA practice
- Java concurrency fundamentals
- SQL basics and window functions

## Adobe
id: adobe
kind: product
focus: dsa, lld, java
practice: merge-k-sorted-lists, word-break, edit-distance, implement-trie-prefix-tree, lld-library-management, singleton-pattern, observer-pattern, java-generics, hld-file-upload-service

### Typical interview rounds
Typically an online assessment or screen → several technical rounds covering DSA, OOP/design and domain topics → hiring manager round.

### DSA preparation focus
Strings, DP, trees, graphs and tries; medium-to-hard problems.

### LLD expectations
OOP design and patterns; class design questions.

### HLD expectations
Document/media services and SaaS for experienced roles.

### Core Java and backend focus
Java fundamentals and OOP depth.

### Behavioral preparation
Collaboration, ownership, creativity.

### Preparation checklist
- DP and string problems
- OOD fundamentals and patterns
- One SaaS system design

## Salesforce
id: salesforce
kind: product
focus: dsa, backend, hld
practice: two-sum, group-anagrams, lru-cache, rest-api-design, api-security, hld-api-gateway, hld-notification-system, cqrs, spring-security-filter-chain, cross-team-collaboration

### Typical interview rounds
Recruiter screen → technical screen → loop with coding, system design and behavioral interviews; format varies by cloud/product team.

### DSA preparation focus
Medium problems with solid code quality.

### LLD expectations
Class/API design within coding rounds.

### HLD expectations
Multi-tenant SaaS platforms: tenancy isolation, APIs, limits, integrations.

### Core Java and backend focus
Java backends, REST APIs, security, scalability for multi-tenant systems.

### Behavioral preparation
Salesforce publicly emphasises its core values (trust, customer success, innovation, equality, sustainability); prepare stories around them.

### Preparation checklist
- Multi-tenant design (limits, isolation)
- API security
- Values-based stories

## Oracle
id: oracle
kind: product
focus: java, database, dsa
practice: sql-isolation-levels, sql-indexes, sql-execution-plans, sql-joins, jvm-architecture-class-loading, jvm-garbage-collection, java-generics, merge-intervals, longest-common-subsequence

### Typical interview rounds
Varies widely by organisation (database, cloud infrastructure, applications): technical screens and several technical rounds with DSA, design and domain questions.

### DSA preparation focus
Standard algorithms and data structures; medium difficulty.

### LLD expectations
OOP and design patterns.

### HLD expectations
Cloud infrastructure and database-backed systems for OCI roles.

### Core Java and backend focus
Java and JVM internals, SQL and database concepts in depth.

### Behavioral preparation
Ownership and collaboration.

### Preparation checklist
- SQL and database internals
- JVM fundamentals
- Medium DSA practice

## LinkedIn
id: linkedin
kind: product
focus: dsa, hld, backend
practice: hld-news-feed, kafka-fundamentals, kafka-delivery-semantics, top-k-frequent-elements, find-median-from-data-stream, hld-search-autocomplete, hld-metrics-collection, clone-graph, star-method

### Typical interview rounds
Recruiter screen → technical phone screen → onsite with coding rounds, system design (for experienced roles), and behavioral/host-manager conversations.

### DSA preparation focus
Medium problems across trees, graphs, heaps and hashing.

### LLD expectations
Clean code within coding rounds.

### HLD expectations
Feeds, messaging, search, data pipelines and event streaming (Kafka originated at LinkedIn).

### Core Java and backend focus
Java backends at scale, streaming systems, data infrastructure.

### Behavioral preparation
Collaboration, ownership, member-first decisions.

### Preparation checklist
- Feed and streaming designs
- Kafka semantics in depth
- Heaps and top-K patterns

## Airbnb
id: airbnb
kind: product
focus: dsa, hld, behavioral
practice: lld-hotel-booking, hld-ticket-booking-system, lld-meeting-room-booking, insert-interval, non-overlapping-intervals, hld-search-autocomplete, hld-payment-system, conflict-resolution, cross-team-collaboration

### Typical interview rounds
Recruiter screen → technical screen → onsite with coding (often practical, sometimes with working code), system design, and dedicated values/culture interviews.

### DSA preparation focus
Practical coding problems with clean implementation; intervals, search and parsing appear often in practice sets.

### LLD expectations
Readable, well-structured code.

### HLD expectations
Marketplace systems: search, booking and availability, payments, reviews.

### Core Java and backend focus
Service design, data consistency for bookings, API quality.

### Behavioral preparation
Airbnb publishes its core values; culture interviews weigh heavily, so prepare authentic stories.

### Preparation checklist
- Booking/availability designs
- Interval problems
- Values-based stories
