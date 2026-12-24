package io.github.nitesh123nits.bookshelf.repository;

import io.github.nitesh123nits.bookshelf.dto.ProgressItem;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.core.namedparam.SqlParameterSource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public class ProgressRepository {
    private final JdbcClient jdbc;
    private final NamedParameterJdbcTemplate batch;

    public ProgressRepository(JdbcClient jdbc, NamedParameterJdbcTemplate batch) {
        this.jdbc = jdbc;
        this.batch = batch;
    }

    public List<ProgressItem> findByUser(long userId) {
        return jdbc.sql("""
                        SELECT book_id, chapter_id, completed, bookmarked, updated_at
                        FROM chapter_progress WHERE user_id = :user ORDER BY book_id, chapter_id""")
                .param("user", userId).query(ProgressItem.class).list();
    }

    /** One atomic statement per row: an older change never overwrites a newer one. Unknown chapters are ignored. */
    public void mergeNewer(long userId, List<ProgressItem> items) {
        batch.batchUpdate("""
                INSERT INTO chapter_progress AS p (user_id, book_id, chapter_id, completed, bookmarked, updated_at)
                SELECT :user, c.book_id, c.id, :completed, :bookmarked, :updatedAt
                FROM chapter c WHERE c.book_id = :book AND c.id = :chapter
                ON CONFLICT (user_id, book_id, chapter_id) DO UPDATE
                SET completed = excluded.completed, bookmarked = excluded.bookmarked, updated_at = excluded.updated_at
                WHERE excluded.updated_at > p.updated_at""",
                items.stream().map(i -> new MapSqlParameterSource("user", userId)
                        .addValue("book", i.bookId()).addValue("chapter", i.chapterId())
                        .addValue("completed", i.completed()).addValue("bookmarked", i.bookmarked())
                        .addValue("updatedAt", i.updatedAt())).toArray(SqlParameterSource[]::new));
    }
}
