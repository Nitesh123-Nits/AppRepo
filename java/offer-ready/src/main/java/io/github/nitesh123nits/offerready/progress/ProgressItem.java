package io.github.nitesh123nits.offerready.progress;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDate;

/** One user's state for one question: status, flags, note and spaced-repetition schedule. */
@Entity
@Table(name = "progress_item")
public class ProgressItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private long userId;

    @Column(name = "question_id", nullable = false)
    private String questionId;

    @Column(nullable = false)
    private String status;

    @Column(nullable = false)
    private boolean bookmarked;

    @Column(nullable = false)
    private boolean difficult;

    @Column(nullable = false)
    private String note;

    @Column(name = "srs_due")
    private LocalDate srsDue;

    @Column(name = "srs_interval", nullable = false)
    private int srsInterval;

    @Column(name = "srs_ease", nullable = false)
    private double srsEase;

    @Column(name = "srs_reps", nullable = false)
    private int srsReps;

    @Column(name = "srs_lapses", nullable = false)
    private int srsLapses;

    /** Client clock (ms) of the last change: decides which version wins when devices disagree. */
    @Column(name = "client_updated_at", nullable = false)
    private long clientUpdatedAt;

    /** Server clock (ms) when this row last changed: lets clients pull only changes since their last sync. */
    @Column(name = "synced_at", nullable = false)
    private long syncedAt;

    protected ProgressItem() {}

    public ProgressItem(long userId, String questionId) {
        this.userId = userId;
        this.questionId = questionId;
        this.status = "ns";
        this.note = "";
        this.srsEase = 2.5;
    }

    /** Applies an incoming version if it is newer than what we hold. Returns true when the row changed. */
    public boolean mergeFrom(ProgressDtos.Item in, long serverNow) {
        if (id != null && in.updatedAt() <= clientUpdatedAt) {
            return false;
        }
        this.status = in.status();
        this.bookmarked = in.bookmarked();
        this.difficult = in.difficult();
        this.note = in.note() == null ? "" : in.note();
        this.srsDue = in.srsDue() == null || in.srsDue().isBlank() ? null : LocalDate.parse(in.srsDue());
        this.srsInterval = in.srsInterval();
        this.srsEase = in.srsEase() <= 0 ? 2.5 : in.srsEase();
        this.srsReps = in.srsReps();
        this.srsLapses = in.srsLapses();
        this.clientUpdatedAt = in.updatedAt();
        this.syncedAt = serverNow;
        return true;
    }

    public ProgressDtos.Item toDto() {
        return new ProgressDtos.Item(questionId, status, bookmarked, difficult, note,
                srsDue == null ? null : srsDue.toString(), srsInterval, srsEase, srsReps, srsLapses, clientUpdatedAt);
    }

    public String getQuestionId() { return questionId; }
    public long getClientUpdatedAt() { return clientUpdatedAt; }
}
