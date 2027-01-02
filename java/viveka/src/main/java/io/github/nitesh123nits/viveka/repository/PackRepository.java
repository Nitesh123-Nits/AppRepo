package io.github.nitesh123nits.viveka.repository;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.nitesh123nits.viveka.dto.PackRequest;
import io.github.nitesh123nits.viveka.dto.PackResponse;
import io.github.nitesh123nits.viveka.dto.PackSummary;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class PackRepository {
    private final JdbcClient jdbc;
    private final ObjectMapper json;

    public PackRepository(JdbcClient jdbc, ObjectMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    public List<PackSummary> list(boolean publishedOnly) {
        return jdbc.sql("SELECT id, title, version, published, updated_at FROM content_pack WHERE published OR NOT :publishedOnly ORDER BY id")
                .param("publishedOnly", publishedOnly)
                .query((rs, n) -> new PackSummary(rs.getString("id"), rs.getString("title"), rs.getInt("version"), rs.getBoolean("published"), rs.getTimestamp("updated_at").toInstant())).list();
    }

    public Optional<PackResponse> published(String id) {
        return jdbc.sql("SELECT id, title, version, content::text AS content FROM content_pack WHERE id = :id AND published").param("id", id).query((rs, n) -> {
            try {
                return new PackResponse(rs.getString("id"), rs.getString("title"), rs.getInt("version"), json.readTree(rs.getString("content")));
            } catch (JsonProcessingException e) {
                throw new IllegalStateException("Stored pack is invalid", e);
            }
        }).optional();
    }

    public int save(String id, PackRequest pack, long editor) {
        return jdbc.sql("""
                        INSERT INTO content_pack (id, title, content, published, updated_by) VALUES (:id, :title, CAST(:content AS jsonb), :published, :editor)
                        ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, content = EXCLUDED.content, published = EXCLUDED.published,
                            updated_by = EXCLUDED.updated_by, updated_at = now(), version = content_pack.version + 1
                        RETURNING version""")
                .param("id", id).param("title", pack.title()).param("content", pack.content().toString()).param("published", pack.published()).param("editor", editor)
                .query(Integer.class).single();
    }

    public boolean delete(String id) { return jdbc.sql("DELETE FROM content_pack WHERE id = :id").param("id", id).update() > 0; }
}
