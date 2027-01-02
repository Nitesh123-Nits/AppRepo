package io.github.nitesh123nits.kaushal.repository;

import io.github.nitesh123nits.kaushal.dto.SubmissionDto.Decision;
import io.github.nitesh123nits.kaushal.dto.SubmissionDto.Summary;
import io.github.nitesh123nits.kaushal.model.SubmissionRow;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class SubmissionRepository {
    private static final String SUMMARY = """
            SELECT s.id, s.slug, s.version, s.title, s.status, s.revision, u.username AS author,
                   to_char(s.created_at, 'YYYY-MM-DD') AS created_at, to_char(s.updated_at, 'YYYY-MM-DD') AS updated_at
            FROM submission s JOIN app_user u ON u.id = s.author_id
            """;
    private static final String ROW = "SELECT id, author_id, slug, version, status, revision, draft::text AS draft FROM submission WHERE id = :id";
    private final JdbcClient jdbc;

    public SubmissionRepository(JdbcClient jdbc) { this.jdbc = jdbc; }

    /** Throws DuplicateKeyException when the skill already has an open submission. */
    public long insert(long authorId, String slug, String version, String title, String draftJson) {
        return jdbc.sql("INSERT INTO submission (author_id, slug, version, title, draft) VALUES (:author, :slug, :version, :title, CAST(:draft AS jsonb)) RETURNING id")
                .param("author", authorId).param("slug", slug).param("version", version).param("title", title).param("draft", draftJson).query(Long.class).single();
    }

    public void revise(long id, String version, String title, String draftJson) {
        jdbc.sql("UPDATE submission SET version = :version, title = :title, draft = CAST(:draft AS jsonb), status = 'PENDING', revision = revision + 1, updated_at = now() WHERE id = :id")
                .param("version", version).param("title", title).param("draft", draftJson).param("id", id).update();
    }

    public void setStatus(long id, String status) { jdbc.sql("UPDATE submission SET status = :status, updated_at = now() WHERE id = :id").param("status", status).param("id", id).update(); }
    public Optional<SubmissionRow> find(long id) { return jdbc.sql(ROW).param("id", id).query(SubmissionRow.class).optional(); }
    /** Two reviewers, or a reviewer and the author, act one after the other. */
    public Optional<SubmissionRow> lock(long id) { return jdbc.sql(ROW + " FOR UPDATE").param("id", id).query(SubmissionRow.class).optional(); }
    public Optional<Summary> summary(long id) { return jdbc.sql(SUMMARY + "WHERE s.id = :id").param("id", id).query(Summary.class).optional(); }
    public List<Summary> byAuthor(long authorId) { return jdbc.sql(SUMMARY + "WHERE s.author_id = :id ORDER BY s.updated_at DESC LIMIT 100").param("id", authorId).query(Summary.class).list(); }
    /** Oldest first, so that nobody waits forever. */
    public List<Summary> byStatus(String status) { return jdbc.sql(SUMMARY + "WHERE s.status = :status ORDER BY s.updated_at LIMIT 200").param("status", status).query(Summary.class).list(); }

    public void addDecision(long id, long reviewerId, int revision, String decision, String note) {
        jdbc.sql("INSERT INTO approval (submission_id, reviewer_id, revision, decision, note) VALUES (:id, :reviewer, :revision, :decision, :note)")
                .param("id", id).param("reviewer", reviewerId).param("revision", revision).param("decision", decision).param("note", note).update();
    }

    public List<Decision> decisions(long id) {
        return jdbc.sql("""
                        SELECT coalesce(u.username, 'former member') AS reviewer, a.revision, a.decision, a.note, to_char(a.decided_at, 'YYYY-MM-DD') AS decided_at
                        FROM approval a LEFT JOIN app_user u ON u.id = a.reviewer_id WHERE a.submission_id = :id ORDER BY a.id DESC""")
                .param("id", id).query(Decision.class).list();
    }
}
