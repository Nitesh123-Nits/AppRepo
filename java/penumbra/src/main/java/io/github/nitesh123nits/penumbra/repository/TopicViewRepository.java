package io.github.nitesh123nits.penumbra.repository;

import io.github.nitesh123nits.penumbra.dto.TrendingTopic;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;

/** One row per reader, topic and day, so refreshing a page can't push a topic up the trending list. */
@Repository
public class TopicViewRepository {
    private final JdbcClient jdbc;

    public TopicViewRepository(JdbcClient jdbc) { this.jdbc = jdbc; }

    public void record(String slug, long userId, LocalDate day) {
        jdbc.sql("INSERT INTO topic_view (slug, user_id, day) VALUES (:slug, :user, :day) ON CONFLICT DO NOTHING")
                .param("slug", slug).param("user", userId).param("day", day).update();
    }

    public List<TrendingTopic> top(LocalDate since, int limit) {
        return jdbc.sql("""
                        SELECT slug, count(DISTINCT user_id) AS readers FROM topic_view
                        WHERE day >= :since GROUP BY slug ORDER BY readers DESC, max(day) DESC, slug LIMIT :limit""")
                .param("since", since).param("limit", limit).query(TrendingTopic.class).list();
    }

    public int deleteBefore(LocalDate day) {
        return jdbc.sql("DELETE FROM topic_view WHERE day < :day").param("day", day).update();
    }
}
