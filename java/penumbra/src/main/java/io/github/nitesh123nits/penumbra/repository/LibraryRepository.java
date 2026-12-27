package io.github.nitesh123nits.penumbra.repository;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public class LibraryRepository {
    private final JdbcClient jdbc;

    public LibraryRepository(JdbcClient jdbc) { this.jdbc = jdbc; }

    public Optional<String> find(long userId) {
        return jdbc.sql("SELECT data::text FROM user_library WHERE user_id = :id").param("id", userId).query(String.class).optional();
    }

    public void save(long userId, String json) {
        jdbc.sql("""
                        INSERT INTO user_library (user_id, data) VALUES (:id, CAST(:data AS jsonb))
                        ON CONFLICT (user_id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()""")
                .param("id", userId).param("data", json).update();
    }
}
