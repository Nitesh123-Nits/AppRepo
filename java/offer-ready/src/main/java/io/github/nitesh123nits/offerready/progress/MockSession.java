package io.github.nitesh123nits.offerready.progress;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Embeddable;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;

import java.util.ArrayList;
import java.util.List;

/** A completed mock interview. Immutable once recorded; identified per user by the client-generated id. */
@Entity
@Table(name = "mock_session")
public class MockSession {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private long userId;

    @Column(name = "client_id", nullable = false)
    private String clientId;

    @Column(nullable = false)
    private String kind;

    private String company;

    @Column(name = "started_at", nullable = false)
    private long startedAt;

    @Column(name = "synced_at", nullable = false)
    private long syncedAt;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "mock_result", joinColumns = @JoinColumn(name = "session_id"))
    @OrderColumn(name = "position")
    private List<Result> results = new ArrayList<>();

    @Embeddable
    public static class Result {
        @Column(name = "question_id", nullable = false) private String questionId;
        @Column(nullable = false) private int rating;
        @Column(nullable = false) private int seconds;
        @Column(name = "points_hit", nullable = false) private int pointsHit;
        @Column(name = "points_total", nullable = false) private int pointsTotal;

        protected Result() {}

        Result(ProgressDtos.MockResult r) {
            this.questionId = r.questionId(); this.rating = r.rating(); this.seconds = r.seconds();
            this.pointsHit = r.pointsHit(); this.pointsTotal = r.pointsTotal();
        }

        ProgressDtos.MockResult toDto() { return new ProgressDtos.MockResult(questionId, rating, seconds, pointsHit, pointsTotal); }
    }

    protected MockSession() {}

    public MockSession(long userId, ProgressDtos.Mock m, long serverNow) {
        this.userId = userId;
        this.clientId = m.clientId();
        this.kind = m.kind();
        this.company = m.company();
        this.startedAt = m.startedAt();
        this.syncedAt = serverNow;
        m.results().forEach(r -> results.add(new Result(r)));
    }

    public ProgressDtos.Mock toDto() {
        return new ProgressDtos.Mock(clientId, kind, company, startedAt, results.stream().map(Result::toDto).toList());
    }

    public String getClientId() { return clientId; }
}
