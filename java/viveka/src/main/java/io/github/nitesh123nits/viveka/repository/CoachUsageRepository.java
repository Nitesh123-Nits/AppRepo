package io.github.nitesh123nits.viveka.repository;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.sql.Timestamp;
import java.time.Instant;

@Repository
public class CoachUsageRepository {
    private final JdbcClient jdbc;

    public CoachUsageRepository(JdbcClient jdbc) { this.jdbc = jdbc; }

    /** Counts one request, or returns false when the hour is used up. A single statement, so parallel requests cannot slip through. */
    public boolean take(long userId, Instant hour, int limit) {
        return jdbc.sql("""
                        INSERT INTO coach_usage (user_id, hour, used) SELECT id, :hour, 1 FROM app_user WHERE id = :user
                        ON CONFLICT (user_id, hour) DO UPDATE SET used = coach_usage.used + 1 WHERE coach_usage.used < :limit""")
                .param("user", userId).param("hour", Timestamp.from(hour)).param("limit", limit).update() > 0;
    }

    public void deleteBefore(Instant hour) { jdbc.sql("DELETE FROM coach_usage WHERE hour < :hour").param("hour", Timestamp.from(hour)).update(); }
}
