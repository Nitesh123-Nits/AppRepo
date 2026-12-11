---
id: stack-overflow
title: Design Stack Overflow (Q&A Platform LLD)
level: Medium
companies: Amazon, Microsoft, Atlassian, Google, Adobe, Intuit
summary: Users, questions, answers, comments, votes, reputation rules, accepted answers, tags and search — with one vote per user enforced.
---
## 1. Requirements

- Users post questions (title, body, tags), answers, and comments on either.
- Upvote/downvote questions and answers (one vote per user per post; can change or retract; can't vote on own post).
- Question author accepts one answer.
- **Reputation:** +10 per upvote on answer, +5 per upvote on question, −2 per downvote received, +15 for accepted answer (rules configurable).
- Search questions by keyword and tag; sort by votes/recency.
- Privileges by reputation (e.g. downvote needs 125) — extension.

## 2. Model

```mermaid
classDiagram
  class User { id name reputation }
  class Post {
    <<abstract>>
    id author body createdAt
    -Map~String,VoteType~ votes
    +score() int
  }
  Post <|-- Question
  Post <|-- Answer
  class Question { title Set~String~ tags List~Answer~ answers acceptedAnswer }
  class Answer { question accepted }
  class Comment { <<record>> author text }
  class ReputationPolicy { <<interface>> +onVote(Post p, VoteType old, VoteType now) int +onAccept() int }
  class QaService { +ask() +answer() +vote() +accept() +search() }
  Post o-- Comment
  Question "1" o-- "0..*" Answer
  QaService --> ReputationPolicy
```

## 3. Code

```java
public enum VoteType { UP, DOWN }

public final class User {
    private final String id, name; private final AtomicInteger reputation = new AtomicInteger(1);
    public User(String id, String name) { this.id = id; this.name = name; }
    public String id() { return id; } public String name() { return name; }
    public int reputation() { return reputation.get(); }
    void addReputation(int delta) { reputation.updateAndGet(r -> Math.max(1, r + delta)); }   // floor at 1
}

public record Comment(User author, String text, Instant at) {}

public abstract class Post {
    private final String id; private final User author; private final String body; private final Instant createdAt = Instant.now();
    private final Map<String, VoteType> votes = new ConcurrentHashMap<>();         // userId → vote (one per user)
    private final List<Comment> comments = new CopyOnWriteArrayList<>();
    protected Post(String id, User author, String body) { this.id = id; this.author = author; this.body = body; }

    /** Returns the previous vote (or null). */
    VoteType vote(User voter, VoteType type) {
        if (voter.id().equals(author.id())) throw new IllegalArgumentException("Cannot vote on your own post");
        return type == null ? votes.remove(voter.id()) : votes.put(voter.id(), type);
    }
    public int score() { return votes.values().stream().mapToInt(v -> v == VoteType.UP ? 1 : -1).sum(); }
    public void comment(User u, String text) { comments.add(new Comment(u, text, Instant.now())); }
    public String id() { return id; } public User author() { return author; } public String body() { return body; } public Instant createdAt() { return createdAt; }
}

public final class Question extends Post {
    private final String title; private final Set<String> tags; private final List<Answer> answers = new CopyOnWriteArrayList<>();
    private volatile Answer accepted;
    public Question(String id, User author, String title, String body, Set<String> tags) { super(id, author, body); this.title = title; this.tags = Set.copyOf(tags); }
    public String title() { return title; } public Set<String> tags() { return tags; } public List<Answer> answers() { return answers; }
    public Optional<Answer> accepted() { return Optional.ofNullable(accepted); }
    synchronized boolean accept(Answer a) { if (accepted == a) return false; accepted = a; return true; }
}

public final class Answer extends Post {
    private final Question question;
    public Answer(String id, User author, Question q, String body) { super(id, author, body); this.question = q; }
    public Question question() { return question; }
}

public interface ReputationPolicy { int voteDelta(Post post, VoteType vote); int acceptBonus(); }
public final class DefaultReputation implements ReputationPolicy {
    public int voteDelta(Post p, VoteType v) { if (v == VoteType.DOWN) return -2; return p instanceof Answer ? 10 : 5; }
    public int acceptBonus() { return 15; }
}

public final class QaService {
    private final Map<String, Question> questions = new ConcurrentHashMap<>();
    private final Map<String, Post> posts = new ConcurrentHashMap<>();
    private final Map<String, Set<String>> tagIndex = new ConcurrentHashMap<>();       // tag → question ids
    private final ReputationPolicy rep; private final AtomicLong seq = new AtomicLong();
    public QaService(ReputationPolicy rep) { this.rep = rep; }

    public Question ask(User u, String title, String body, Set<String> tags) {
        Question q = new Question("Q" + seq.incrementAndGet(), u, title, body, tags);
        questions.put(q.id(), q); posts.put(q.id(), q);
        tags.forEach(t -> tagIndex.computeIfAbsent(t.toLowerCase(), k -> ConcurrentHashMap.newKeySet()).add(q.id()));
        return q;
    }
    public Answer answer(User u, String questionId, String body) {
        Question q = Optional.ofNullable(questions.get(questionId)).orElseThrow();
        Answer a = new Answer("A" + seq.incrementAndGet(), u, q, body);
        q.answers().add(a); posts.put(a.id(), a);
        return a;
    }
    /** type == null retracts. Reputation adjusts by the difference between old and new vote. */
    public void vote(User voter, String postId, VoteType type) {
        Post p = Optional.ofNullable(posts.get(postId)).orElseThrow();
        VoteType old = p.vote(voter, type);
        int delta = (type == null ? 0 : rep.voteDelta(p, type)) - (old == null ? 0 : rep.voteDelta(p, old));
        p.author().addReputation(delta);
    }
    public void accept(User asker, String answerId) {
        Answer a = (Answer) posts.get(answerId);
        Question q = a.question();
        if (!q.author().id().equals(asker.id())) throw new IllegalStateException("Only the asker can accept");
        Answer previous = q.accepted().orElse(null);
        if (q.accept(a)) {
            if (previous != null) previous.author().addReputation(-rep.acceptBonus());
            a.author().addReputation(rep.acceptBonus());
        }
    }
    public List<Question> search(String keyword, String tag) {
        Collection<Question> pool = tag == null ? questions.values()
            : tagIndex.getOrDefault(tag.toLowerCase(), Set.of()).stream().map(questions::get).toList();
        String k = keyword == null ? "" : keyword.toLowerCase();
        return pool.stream().filter(q -> q.title().toLowerCase().contains(k) || q.body().toLowerCase().contains(k))
            .sorted(Comparator.comparingInt(Question::score).reversed().thenComparing(Question::createdAt, Comparator.reverseOrder()))
            .toList();
    }
}

public class Main {
    public static void main(String[] args) {
        QaService qa = new QaService(new DefaultReputation());
        User asha = new User("u1", "Asha"), bala = new User("u2", "Bala"), chen = new User("u3", "Chen");
        Question q = qa.ask(asha, "How does Kafka guarantee ordering?", "Is ordering global or per partition?", Set.of("kafka", "distributed-systems"));
        Answer a = qa.answer(bala, q.id(), "Ordering is guaranteed per partition; use a key to route related events together.");
        qa.vote(chen, a.id(), VoteType.UP); qa.vote(asha, a.id(), VoteType.UP); qa.vote(chen, q.id(), VoteType.UP);
        qa.vote(chen, a.id(), VoteType.DOWN);                         // Chen changes his mind: +10 → −2
        qa.accept(asha, a.id());
        System.out.printf("Bala rep=%d, Asha rep=%d, answer score=%d%n", bala.reputation(), asha.reputation(), a.score());
        System.out.println(qa.search("ordering", "kafka").get(0).title());
    }
}
```

## 4. Discussion

- **One vote per user per post:** a map keyed by user id makes vote/change/retract idempotent; reputation applies the **difference** between old and new vote.
- **Reputation rules** behind a policy (Strategy) — easy to change values or add bounty/badges.
- **Accepted answer** moves cleanly (bonus removed from the previous answer's author).
- **Search:** tag index here; real systems use Elasticsearch with ranking by score, recency and text relevance.
- **Extensions:** privileges by reputation (check before downvote/close), bounties, badges (Observer on events), edits with revision history (Memento), moderation flags and close votes (State on question: OPEN/CLOSED/DUPLICATE).
