package io.github.nitesh123nits.viveka.repository;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.nitesh123nits.viveka.dto.AttemptDto;
import io.github.nitesh123nits.viveka.dto.EntryDto;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public class SyncRepository {
    /** A row together with its place in the order of changes. */
    public record Numbered<T>(long seq, T row) {}

    private final JdbcTemplate template;
    private final JdbcClient jdbc;
    private final ObjectMapper json;

    public SyncRepository(JdbcTemplate template, JdbcClient jdbc, ObjectMapper json) {
        this.template = template;
        this.jdbc = jdbc;
        this.json = json;
    }

    /** One sync at a time for each person. Without it, a number could become visible after a higher one was already read. */
    public boolean lockUser(long userId) {
        return jdbc.sql("SELECT id FROM app_user WHERE id = :id FOR UPDATE").param("id", userId).query(Long.class).optional().isPresent();
    }

    public void insertAttempts(long userId, List<AttemptDto> rows) {
        template.batchUpdate("""
                INSERT INTO attempt (user_id, id, item, kind, skill, sub, level, score, conf, ms, mode, at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (user_id, id) DO NOTHING""",
                rows.stream().map(a -> new Object[]{userId, a.id(), a.item(), a.kind(), a.skill(), a.sub(), a.level(), a.score(), a.conf(), a.ms(), a.mode(), Timestamp.from(a.at())}).toList());
    }

    public void upsertEntries(long userId, List<EntryDto> rows) {
        template.batchUpdate("""
                INSERT INTO entry (user_id, id, type, item, title, text, data, at, updated, deleted)
                VALUES (?, ?, ?, ?, ?, ?, CAST(? AS jsonb), ?, ?, ?)
                ON CONFLICT (user_id, id) DO UPDATE SET type = EXCLUDED.type, item = EXCLUDED.item, title = EXCLUDED.title, text = EXCLUDED.text,
                    data = EXCLUDED.data, updated = EXCLUDED.updated, deleted = EXCLUDED.deleted, seq = nextval('sync_seq')
                WHERE EXCLUDED.updated > entry.updated""",
                rows.stream().map(e -> new Object[]{userId, e.id(), e.type(), e.item(), e.title(), e.text(),
                        e.data() == null || e.data().isNull() ? null : e.data().toString(), Timestamp.from(e.at()), Timestamp.from(e.updated()), e.deleted()}).toList());
    }

    public List<Numbered<AttemptDto>> attemptsAfter(long userId, long cursor, int limit) {
        return jdbc.sql("SELECT * FROM attempt WHERE user_id = :user AND seq > :cursor ORDER BY seq LIMIT :limit")
                .param("user", userId).param("cursor", cursor).param("limit", limit)
                .query((rs, n) -> new Numbered<>(rs.getLong("seq"), new AttemptDto(rs.getObject("id", UUID.class), rs.getString("item"), rs.getString("kind"),
                        rs.getString("skill"), rs.getString("sub"), rs.getInt("level"), rs.getDouble("score"),
                        rs.getObject("conf", Integer.class), rs.getLong("ms"), rs.getString("mode"), instant(rs, "at")))).list();
    }

    public List<Numbered<EntryDto>> entriesAfter(long userId, long cursor, int limit) {
        return jdbc.sql("SELECT * FROM entry WHERE user_id = :user AND seq > :cursor ORDER BY seq LIMIT :limit")
                .param("user", userId).param("cursor", cursor).param("limit", limit)
                .query((rs, n) -> new Numbered<>(rs.getLong("seq"), new EntryDto(rs.getObject("id", UUID.class), rs.getString("type"), rs.getString("item"),
                        rs.getString("title"), rs.getString("text"), parse(rs.getString("data")), instant(rs, "at"), instant(rs, "updated"), rs.getBoolean("deleted")))).list();
    }

    public Optional<JsonNode> learning(long userId) {
        return jdbc.sql("SELECT data::text FROM learning WHERE user_id = :id").param("id", userId).query(String.class).optional().map(this::parse);
    }

    public void saveLearning(long userId, JsonNode data) {
        jdbc.sql("""
                        INSERT INTO learning (user_id, data) VALUES (:id, CAST(:data AS jsonb))
                        ON CONFLICT (user_id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()""")
                .param("id", userId).param("data", data.toString()).update();
    }

    private static Instant instant(ResultSet rs, String column) throws SQLException { return rs.getTimestamp(column).toInstant(); }

    private JsonNode parse(String text) {
        try {
            return text == null ? null : json.readTree(text);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Stored JSON is invalid", e);
        }
    }
}
