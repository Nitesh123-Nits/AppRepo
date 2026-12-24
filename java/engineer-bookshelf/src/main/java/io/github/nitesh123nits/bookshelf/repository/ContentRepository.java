package io.github.nitesh123nits.bookshelf.repository;

import io.github.nitesh123nits.bookshelf.dto.BookResponse.ChapterSummary;
import io.github.nitesh123nits.bookshelf.dto.SearchHit;
import io.github.nitesh123nits.bookshelf.model.Book;
import io.github.nitesh123nits.bookshelf.model.Chapter;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.core.namedparam.SimplePropertySqlParameterSource;
import org.springframework.jdbc.core.namedparam.SqlParameterSource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Repository
public class ContentRepository {
    private final JdbcClient jdbc;
    private final NamedParameterJdbcTemplate batch;

    public ContentRepository(JdbcClient jdbc, NamedParameterJdbcTemplate batch) {
        this.jdbc = jdbc;
        this.batch = batch;
    }

    public List<Book> findBooks() {
        return jdbc.sql("SELECT id, position, title, subtitle, authors, edition, about, color, source FROM book ORDER BY position")
                .query(Book.class).list();
    }

    /** Chapter lists of all books in one query, keyed by book id. */
    public Map<String, List<ChapterSummary>> findChapterSummaries() {
        Map<String, List<ChapterSummary>> byBook = new LinkedHashMap<>();
        jdbc.sql("SELECT book_id, id, no, title, part, minutes, has_notes FROM chapter ORDER BY book_id, position")
                .query(rs -> {
                    byBook.computeIfAbsent(rs.getString("book_id"), id -> new ArrayList<>()).add(new ChapterSummary(
                            rs.getString("id"), rs.getString("no"), rs.getString("title"), rs.getString("part"),
                            rs.getInt("minutes"), rs.getBoolean("has_notes")));
                });
        return byBook;
    }

    public Optional<String> findChapterContent(String bookId, String chapterId) {
        return jdbc.sql("SELECT content::text FROM chapter WHERE book_id = :book AND id = :chapter")
                .param("book", bookId).param("chapter", chapterId).query(String.class).optional();
    }

    /** Ranks title matches over concept names over prose. Snippets are only built for the rows returned. */
    public List<SearchHit> search(String query, String bookId, int limit) {
        return jdbc.sql("""
                        SELECT hit.book_id, b.title AS book_title, hit.id AS chapter_id, hit.no AS chapter_no, hit.title AS chapter_title,
                               ts_headline('english', hit.body, hit.q, 'StartSel="", StopSel="", MaxWords=35, MinWords=20') AS snippet
                        FROM (SELECT c.*, q, ts_rank(c.search, q) AS rank
                              FROM chapter c, websearch_to_tsquery('english', :query) q
                              WHERE c.search @@ q AND (CAST(:book AS text) IS NULL OR c.book_id = :book)
                              ORDER BY rank DESC, c.book_id, c.position
                              LIMIT :limit) hit
                        JOIN book b ON b.id = hit.book_id
                        ORDER BY hit.rank DESC, b.position, hit.position""")
                .param("query", query).param("book", bookId).param("limit", limit)
                .query(SearchHit.class).list();
    }

    /** Held until the transaction ends, so that several instances starting together seed once. */
    public void lockForSeeding() {
        jdbc.sql("SELECT pg_advisory_xact_lock(7301)").query(rs -> { });
    }

    public Optional<String> findVersion() {
        return jdbc.sql("SELECT version FROM content_version").query(String.class).optional();
    }

    public void replaceAll(List<Book> books, List<Chapter> chapters, String version) {
        jdbc.sql("DELETE FROM book").update();           // chapters go with their book; progress has no foreign key here
        batch.batchUpdate("""
                INSERT INTO book (id, position, title, subtitle, authors, edition, about, color, source)
                VALUES (:id, :position, :title, :subtitle, :authors, :edition, :about, :color, :source)""", parameters(books));
        batch.batchUpdate("""
                INSERT INTO chapter (book_id, id, position, no, title, part, minutes, has_notes, content, concepts, body)
                VALUES (:bookId, :id, :position, :no, :title, :part, :minutes, :hasNotes, CAST(:content AS jsonb), :concepts, :body)""", parameters(chapters));
        jdbc.sql("""
                        INSERT INTO content_version (version) VALUES (:version)
                        ON CONFLICT (only_row) DO UPDATE SET version = excluded.version, loaded_at = now()""")
                .param("version", version).update();
    }

    private static SqlParameterSource[] parameters(List<?> rows) {
        return rows.stream().map(SimplePropertySqlParameterSource::new).toArray(SqlParameterSource[]::new);
    }
}
