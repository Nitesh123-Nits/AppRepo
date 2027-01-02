package io.github.nitesh123nits.kaushal.repository;

import io.github.nitesh123nits.kaushal.dto.AdminDto.AuditEntry;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.List;

/** Insert and read only. The database refuses changes as well. */
@Repository
public class AuditRepository {
    private final JdbcClient jdbc;

    public AuditRepository(JdbcClient jdbc) { this.jdbc = jdbc; }

    /** Call inside the transaction of the change, so that neither exists without the other. */
    public void record(String actor, String action, String target, String details) {
        jdbc.sql("INSERT INTO audit_log (actor, action, target, details) VALUES (:actor, :action, :target, :details)")
                .param("actor", actor).param("action", action).param("target", target).param("details", details).update();
    }

    public List<AuditEntry> latest(long before, int limit) {
        return jdbc.sql("SELECT id, to_char(occurred_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS occurred_at, actor, action, target, details FROM audit_log WHERE id < :before ORDER BY id DESC LIMIT :limit")
                .param("before", before).param("limit", limit).query(AuditEntry.class).list();
    }
}
